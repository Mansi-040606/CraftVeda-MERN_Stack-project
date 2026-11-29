import express from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { body } from 'express-validator';
import Donation from '../models/Donation.js';
import Order from '../models/Order.js';
import WorkshopBooking from '../models/WorkshopBooking.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import {
  amountInPaise,
  isCapturedPayment,
  isValidPaymentSignature,
  parsePaymentReceipt,
  PAYMENT_CURRENCY
} from '../utils/razorpayPayment.js';

const router = express.Router();
const references = {
  order: { Model: Order, owner: 'user', amount: (record) => record.total },
  donation: { Model: Donation, owner: 'donor', amount: (record) => record.amount },
  workshop: { Model: WorkshopBooking, owner: 'user', amount: (record) => record.amount }
};
const onlineMethods = new Set(['razorpay', 'card', 'upi', 'netbanking', 'wallet']);

const createOrderValidators = [
  body('referenceType').isIn(Object.keys(references)).withMessage('Unsupported payment type'),
  body('referenceId').isMongoId().withMessage('A valid payment reference is required')
];

const verifyValidators = [
  body('razorpay_order_id').isString().notEmpty().withMessage('Razorpay order ID is required'),
  body('razorpay_payment_id').isString().notEmpty().withMessage('Razorpay payment ID is required'),
  body('razorpay_signature').isString().notEmpty().withMessage('Razorpay signature is required')
];

function getRazorpay() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new ApiError(503, 'Razorpay is not configured. Add your test or live keys to the backend environment.');
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

function getPaymentStatus(type, record) {
  if (type === 'donation') return record.paymentStatus === 'completed';
  return record.paymentStatus === 'paid';
}

function getPaymentResponse(type, record, alreadyPaid = false) {
  const responseKey = type === 'order' ? 'order' : type === 'donation' ? 'donation' : 'booking';
  return { success: true, alreadyPaid, [responseKey]: record };
}

function assertRecordCanBePaid(type, record) {
  if (type === 'order') {
    if (record.orderStatus === 'cancelled') throw new ApiError(400, 'Cancelled orders cannot be paid');
    if (record.paymentStatus === 'refunded') throw new ApiError(400, 'Refunded orders cannot be paid');
    if (!onlineMethods.has(record.paymentMethod)) {
      throw new ApiError(400, 'This order was not created with online payment');
    }
  }
  if (type === 'donation' && record.paymentStatus === 'refunded') {
    throw new ApiError(400, 'Refunded donations cannot be paid');
  }
  if (type === 'workshop') {
    if (record.status === 'cancelled' || record.status === 'completed') {
      throw new ApiError(400, 'This workshop booking cannot be paid');
    }
    if (record.paymentStatus === 'refunded') throw new ApiError(400, 'Refunded bookings cannot be paid');
  }
}

async function findOwnedRecord(type, id, userId) {
  const { Model, owner } = references[type];
  const record = await Model.findById(id);
  if (!record || record[owner].toString() !== userId.toString()) {
    throw new ApiError(404, 'Payment record not found');
  }
  return record;
}

function getExpectedPayment(type, record, razorpayOrderId) {
  return {
    orderId: razorpayOrderId,
    amount: amountInPaise(references[type].amount(record)),
    currency: PAYMENT_CURRENCY,
    receipt: `${type}_${record._id}`
  };
}

function assertProviderOrder(providerOrder, expected) {
  if (
    providerOrder.id !== expected.orderId ||
    providerOrder.receipt !== expected.receipt ||
    providerOrder.amount !== expected.amount ||
    providerOrder.currency !== expected.currency
  ) {
    throw new ApiError(400, 'Razorpay order does not match this payment');
  }
}

async function markRecordPaid(type, record, payment) {
  assertRecordCanBePaid(type, record);
  if (getPaymentStatus(type, record)) {
    if (record.paymentId === payment.id) return record;
    throw new ApiError(409, 'This payment record has already been paid');
  }

  record.paymentId = payment.id;
  record.razorpayOrderId = payment.order_id;
  record.paymentStatus = type === 'donation' ? 'completed' : 'paid';
  if (type === 'order' && record.orderStatus === 'pending') record.orderStatus = 'confirmed';
  await record.save();
  return record;
}

async function reconcileExistingOrder(gateway, type, record, expected, providerOrder) {
  if (providerOrder.status !== 'paid' && Number(providerOrder.amount_paid || 0) === 0) return null;

  const payments = await gateway.orders.fetchPayments(expected.orderId);
  const payment = payments.items?.find((candidate) =>
    isCapturedPayment(candidate, {
      paymentId: candidate.id,
      orderId: expected.orderId,
      amount: expected.amount,
      currency: expected.currency
    })
  );
  if (!payment) {
    throw new ApiError(409, 'Razorpay reports a payment attempt, but no matching captured payment was found');
  }

  await markRecordPaid(type, record, payment);
  return getPaymentResponse(type, record, true);
}

router.post('/create-order', protect, createOrderValidators, validate, catchAsync(async (req, res) => {
  const { referenceType, referenceId } = req.body;
  if (!mongoose.isValidObjectId(referenceId)) throw new ApiError(400, 'Invalid payment reference');

  const record = await findOwnedRecord(referenceType, referenceId, req.user._id);
  assertRecordCanBePaid(referenceType, record);
  if (getPaymentStatus(referenceType, record)) {
    return res.json(getPaymentResponse(referenceType, record, true));
  }

  const expected = getExpectedPayment(referenceType, record, record.razorpayOrderId);
  const gateway = getRazorpay();
  let razorpayOrder;

  if (record.razorpayOrderId) {
    razorpayOrder = await gateway.orders.fetch(record.razorpayOrderId);
    assertProviderOrder(razorpayOrder, expected);

    const reconciled = await reconcileExistingOrder(gateway, referenceType, record, expected, razorpayOrder);
    if (reconciled) return res.json(reconciled);
    if (!['created', 'attempted'].includes(razorpayOrder.status)) {
      throw new ApiError(409, 'This Razorpay order is no longer available for payment');
    }
  } else {
    razorpayOrder = await gateway.orders.create({
      amount: expected.amount,
      currency: expected.currency,
      receipt: expected.receipt
    });
    assertProviderOrder(razorpayOrder, { ...expected, orderId: razorpayOrder.id });
    record.razorpayOrderId = razorpayOrder.id;
    await record.save();
    expected.orderId = razorpayOrder.id;
  }

  res.json({
    success: true,
    key: process.env.RAZORPAY_KEY_ID,
    razorpayOrderId: razorpayOrder.id,
    amount: expected.amount,
    currency: expected.currency
  });
}));

router.post('/verify', protect, verifyValidators, validate, catchAsync(async (req, res) => {
  const { razorpay_order_id: razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!process.env.RAZORPAY_KEY_ID || !secret) {
    throw new ApiError(503, 'Razorpay is not configured. Add your test or live keys to the backend environment.');
  }
  if (!isValidPaymentSignature(razorpayOrderId, paymentId, signature, secret)) {
    throw new ApiError(400, 'Invalid Razorpay payment signature');
  }

  const gateway = getRazorpay();
  const providerOrder = await gateway.orders.fetch(razorpayOrderId);
  const receipt = parsePaymentReceipt(providerOrder.receipt);
  if (!receipt) throw new ApiError(400, 'Razorpay order has an invalid payment receipt');

  const record = await findOwnedRecord(receipt.referenceType, receipt.referenceId, req.user._id);
  assertRecordCanBePaid(receipt.referenceType, record);
  const expected = getExpectedPayment(receipt.referenceType, record, razorpayOrderId);
  assertProviderOrder(providerOrder, expected);
  if (record.razorpayOrderId && record.razorpayOrderId !== razorpayOrderId) {
    throw new ApiError(400, 'Razorpay order does not match this payment record');
  }

  let payment = await gateway.payments.fetch(paymentId);
  if (
    payment.id !== paymentId ||
    payment.order_id !== razorpayOrderId ||
    payment.amount !== expected.amount ||
    payment.currency !== expected.currency
  ) {
    throw new ApiError(400, 'Razorpay payment details do not match this order');
  }
  if (payment.status === 'authorized') {
    await gateway.payments.capture(paymentId, expected.amount, expected.currency);
    payment = await gateway.payments.fetch(paymentId);
  }
  if (!isCapturedPayment(payment, {
    paymentId,
    orderId: razorpayOrderId,
    amount: expected.amount,
    currency: expected.currency
  })) {
    throw new ApiError(400, 'Razorpay payment has not been captured');
  }

  await markRecordPaid(receipt.referenceType, record, payment);
  res.json(getPaymentResponse(receipt.referenceType, record));
}));

export default router;
