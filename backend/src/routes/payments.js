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

// UI USED IN:
// /checkout (pay for order), /donate (pay for donation), /workshop/:id book flow
// (pay for booking), plus their success handlers calling /verify.
// HOW USED: protect = logged-in payer only; express-validator + validate on bodies;
// Razorpay SDK for gateway orders/payments; catchAsync for errors.
// MAIN QUERY PURPOSE: load owned Order/Donation/WorkshopBooking, persist payment ids,
// mark records paid exactly once.
const router = express.Router();

// HOW USED: maps referenceType → model, owner field and amount getter so the
// same handlers serve orders, donations and workshop bookings.
const references = {
  order: { Model: Order, owner: 'user', amount: (record) => record.total },
  donation: { Model: Donation, owner: 'donor', amount: (record) => record.amount },
  workshop: { Model: WorkshopBooking, owner: 'user', amount: (record) => record.amount }
};
const onlineMethods = new Set(['razorpay', 'card', 'upi', 'netbanking', 'wallet']);

// HOW USED: express-validator chain for POST /create-order body validation.
const createOrderValidators = [
  body('referenceType').isIn(Object.keys(references)).withMessage('Unsupported payment type'),
  body('referenceId').isMongoId().withMessage('A valid payment reference is required')
];

// HOW USED: express-validator chain for POST /verify (Razorpay callback fields).
const verifyValidators = [
  body('razorpay_order_id').isString().notEmpty().withMessage('Razorpay order ID is required'),
  body('razorpay_payment_id').isString().notEmpty().withMessage('Razorpay payment ID is required'),
  body('razorpay_signature').isString().notEmpty().withMessage('Razorpay signature is required')
];

// HOW USED: builds a Razorpay client; 503 when env keys are missing.
function getRazorpay() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new ApiError(503, 'Razorpay is not configured. Add your test or live keys to the backend environment.');
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

// HOW USED: normalizes paid-state across record types (donation uses 'completed').
function getPaymentStatus(type, record) {
  if (type === 'donation') return record.paymentStatus === 'completed';
  return record.paymentStatus === 'paid';
}

// HOW USED: shapes the JSON response key per type (order/donation/booking).
function getPaymentResponse(type, record, alreadyPaid = false) {
  const responseKey = type === 'order' ? 'order' : type === 'donation' ? 'donation' : 'booking';
  return { success: true, alreadyPaid, [responseKey]: record };
}

// HOW USED: business rules blocking payment on cancelled/refunded/COD records.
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

// HOW USED: loads the referenced record and enforces it belongs to the caller.
async function findOwnedRecord(type, id, userId) {
  const { Model, owner } = references[type];

  // QUERY: main — fetch Order/Donation/WorkshopBooking by id for ownership check.
  const record = await Model.findById(id);
  if (!record || record[owner].toString() !== userId.toString()) {
    throw new ApiError(404, 'Payment record not found');
  }
  return record;
}

// HOW USED: expected Razorpay order params (amount in paise, receipt `type_id`).
function getExpectedPayment(type, record, razorpayOrderId) {
  return {
    orderId: razorpayOrderId,
    amount: amountInPaise(references[type].amount(record)),
    currency: PAYMENT_CURRENCY,
    receipt: `${type}_${record._id}`
  };
}

// HOW USED: ensures the gateway order matches our stored expectation (anti-tamper).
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

// HOW USED: idempotent paid-marking; rejects double payment with a different id.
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

  // QUERY: main — persist paymentId/razorpayOrderId/status on the record.
  await record.save();
  return record;
}

// HOW USED: if the gateway already reports a captured payment, reconcile our
// record to paid instead of failing the client retry.
async function reconcileExistingOrder(gateway, type, record, expected, providerOrder) {
  if (providerOrder.status !== 'paid' && Number(providerOrder.amount_paid || 0) === 0) return null;

  // HOW USED: gateway API call (not a DB query) listing payments on the order.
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

// WHERE USED: POST /api/payments/create-order — /checkout, /donate and workshop
// booking pages starting an online payment.
// HOW USED: protect + createOrderValidators + validate; loads owned record,
// reuses existing gateway order or creates a new one, returns key + order id.
router.post('/create-order', protect, createOrderValidators, validate, catchAsync(async (req, res) => {
  const { referenceType, referenceId } = req.body;
  if (!mongoose.isValidObjectId(referenceId)) throw new ApiError(400, 'Invalid payment reference');

  // QUERY: main — load the payer-owned Order/Donation/WorkshopBooking to pay.
  const record = await findOwnedRecord(referenceType, referenceId, req.user._id);
  assertRecordCanBePaid(referenceType, record);
  if (getPaymentStatus(referenceType, record)) {
    return res.json(getPaymentResponse(referenceType, record, true));
  }

  const expected = getExpectedPayment(referenceType, record, record.razorpayOrderId);
  const gateway = getRazorpay();
  let razorpayOrder;

  if (record.razorpayOrderId) {
    // HOW USED: reuse path — fetch prior gateway order and verify it matches.
    razorpayOrder = await gateway.orders.fetch(record.razorpayOrderId);
    assertProviderOrder(razorpayOrder, expected);

    const reconciled = await reconcileExistingOrder(gateway, referenceType, record, expected, razorpayOrder);
    if (reconciled) return res.json(reconciled);
    if (!['created', 'attempted'].includes(razorpayOrder.status)) {
      throw new ApiError(409, 'This Razorpay order is no longer available for payment');
    }
  } else {
    // HOW USED: create path — new gateway order for this record's amount.
    razorpayOrder = await gateway.orders.create({
      amount: expected.amount,
      currency: expected.currency,
      receipt: expected.receipt
    });
    assertProviderOrder(razorpayOrder, { ...expected, orderId: razorpayOrder.id });
    record.razorpayOrderId = razorpayOrder.id;

    // QUERY: main — store the new razorpayOrderId on the record for later verify.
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

// WHERE USED: POST /api/payments/verify — Razorpay checkout success callback
// from /checkout, /donate and workshop booking pages.
// HOW USED: protect + verifyValidators + validate; signature check first,
// then gateway fetch/capture, then mark record paid.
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

  // HOW USED: gateway API call (not a DB query) — receipt encodes type + record id.
  const providerOrder = await gateway.orders.fetch(razorpayOrderId);
  const receipt = parsePaymentReceipt(providerOrder.receipt);
  if (!receipt) throw new ApiError(400, 'Razorpay order has an invalid payment receipt');

  // QUERY: main — load owned record named in the receipt for final validation.
  const record = await findOwnedRecord(receipt.referenceType, receipt.referenceId, req.user._id);
  assertRecordCanBePaid(receipt.referenceType, record);
  const expected = getExpectedPayment(receipt.referenceType, record, razorpayOrderId);
  assertProviderOrder(providerOrder, expected);
  if (record.razorpayOrderId && record.razorpayOrderId !== razorpayOrderId) {
    throw new ApiError(400, 'Razorpay order does not match this payment record');
  }

  // HOW USED: gateway API calls (not DB queries) — fetch, capture if authorized, re-fetch.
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
