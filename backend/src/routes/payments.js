import express from 'express';
import { isIP } from 'node:net';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import Donation from '../models/Donation.js';
import Order from '../models/Order.js';
import WorkshopBooking from '../models/WorkshopBooking.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import {
  assertCashfreeConfigured,
  cashfreeAmount,
  cashfreeRequest,
  CashfreeRequestError,
  isCashfreeWebhookSignatureValid,
  nextCashfreeOrderId,
  parseCashfreeOrderId,
  PAYMENT_CURRENCY
} from '../utils/cashfreePayment.js';

const router = express.Router();
const PHONE_PATTERN = /^\d{10}$/;
const onlineMethods = new Set(['razorpay', 'card', 'upi', 'netbanking', 'wallet']);
const references = {
  order: { Model: Order, owner: 'user', amount: (record) => record.total },
  donation: { Model: Donation, owner: 'donor', amount: (record) => record.amount },
  workshop: { Model: WorkshopBooking, owner: 'user', amount: (record) => record.amount }
};

const referenceValidators = [
  body('referenceType').isIn(Object.keys(references)).withMessage('Unsupported payment type'),
  body('referenceId').isMongoId().withMessage('A valid payment reference is required'),
  body('phone')
    .optional()
    .matches(PHONE_PATTERN)
    .withMessage('Enter a valid 10-digit phone number')
];

function isPaid(type, record) {
  return type === 'donation'
    ? record.paymentStatus === 'completed'
    : record.paymentStatus === 'paid';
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

async function getPhoneNumber(user, requestedPhone) {
  const phone = (requestedPhone || user.phone || '').trim();
  if (!PHONE_PATTERN.test(phone)) {
    throw new ApiError(400, 'A valid 10-digit phone number is required for online payment');
  }
  if (!user.phone) {
    user.phone = phone;
    await user.save();
  }
  return phone;
}

function getReturnUrl(type, record) {
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim();
  let base;
  try {
    base = new URL(clientUrl).origin;
  } catch {
    throw new ApiError(503, 'Online payments are not configured');
  }
  if (type === 'donation') {
    return `${base}/donate?cashfree_order_id={order_id}&reference_id=${record._id}`;
  }
  if (type === 'workshop') {
    return `${base}/my-bookings?cashfree_order_id={order_id}&reference_id=${record._id}`;
  }
  return `${base}/order/${record._id}?cashfree_order_id={order_id}`;
}

function getNotifyUrl() {
  const configuredUrl = process.env.CASHFREE_WEBHOOK_URL;
  if (!configuredUrl) return undefined;

  let url;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new ApiError(503, 'Online payments are not configured');
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    url.protocol !== 'https:' ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.test') ||
    isIP(hostname)
  ) {
    throw new ApiError(503, 'Online payments are not configured');
  }
  return url.toString();
}

function amountMatches(actual, expected) {
  return Number.isFinite(Number(actual)) && Number(actual).toFixed(2) === expected.toFixed(2);
}

function assertProviderOrder(providerOrder, orderId, expectedAmount) {
  if (
    providerOrder.order_id !== orderId ||
    providerOrder.order_currency !== PAYMENT_CURRENCY ||
    !amountMatches(providerOrder.order_amount, expectedAmount)
  ) {
    throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
  }
}

async function getProviderPayments(orderId) {
  const payments = await cashfreeRequest(
    'GET',
    `/orders/${encodeURIComponent(orderId)}/payments`,
    { operation: 'get payments' }
  );
  if (!Array.isArray(payments)) {
    throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
  }
  return payments;
}

function getLatestPayment(payments) {
  return [...payments].sort((a, b) =>
    new Date(b.payment_time || 0).getTime() - new Date(a.payment_time || 0).getTime()
  )[0];
}

function findSuccessfulPayment(payments, orderId, expectedAmount) {
  return payments.find((payment) =>
    payment.payment_status === 'SUCCESS' &&
    payment.order_id === orderId &&
    payment.order_currency === PAYMENT_CURRENCY &&
    payment.payment_currency === PAYMENT_CURRENCY &&
    amountMatches(payment.order_amount, expectedAmount) &&
    amountMatches(payment.payment_amount, expectedAmount) &&
    typeof payment.cf_payment_id === 'string' &&
    payment.cf_payment_id.length > 0
  );
}

async function markRecordPaid(type, record, orderId, paymentId) {
  assertRecordCanBePaid(type, record);
  if (isPaid(type, record)) {
    if (record.cashfreePaymentId === paymentId) return record;
    throw new ApiError(409, 'This payment record has already been paid');
  }

  record.paymentId = paymentId;
  record.cashfreeOrderId = orderId;
  record.cashfreePaymentId = paymentId;
  record.paymentStatus = type === 'donation' ? 'completed' : 'paid';
  if (type === 'order' && record.orderStatus === 'pending') record.orderStatus = 'confirmed';
  await record.save();
  return record;
}

function paymentResponse(type, record, alreadyPaid = false) {
  const responseKey = type === 'order' ? 'order' : type === 'donation' ? 'donation' : 'booking';
  return { success: true, alreadyPaid, [responseKey]: record };
}

async function reconcilePaidOrder(type, record, orderId, expectedAmount, providerOrder, payments) {
  const payment = findSuccessfulPayment(payments, orderId, expectedAmount);
  if (providerOrder.order_status !== 'PAID' || !payment) {
    if (providerOrder.order_status === 'PAID') {
      throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
    }
    return null;
  }
  await markRecordPaid(type, record, orderId, payment.cf_payment_id);
  return paymentResponse(type, record, true);
}

async function createProviderOrder(type, record, orderId, amount, phone, user, reserveAttempt) {
  record.cashfreeOrderId = orderId;
  if (reserveAttempt) record.cashfreeAttemptCount = Number(record.cashfreeAttemptCount || 0) + 1;
  await record.save();

  const notifyUrl = getNotifyUrl();
  const orderBody = {
    order_id: orderId,
    order_amount: amount,
    order_currency: PAYMENT_CURRENCY,
    customer_details: {
      customer_id: user._id.toString(),
      customer_name: user.name || 'CraftVeda Customer',
      customer_email: user.email,
      customer_phone: phone
    },
    order_meta: {
      return_url: getReturnUrl(type, record),
      ...(notifyUrl ? { notify_url: notifyUrl } : {})
    },
    order_note: `CraftVeda ${type} ${record._id}`
  };
  const providerOrder = await cashfreeRequest('POST', '/orders', {
    body: orderBody,
    operation: 'create order'
  });
  assertProviderOrder(providerOrder, orderId, amount);
  if (
    providerOrder.order_status !== 'ACTIVE' ||
    typeof providerOrder.payment_session_id !== 'string' ||
    !providerOrder.payment_session_id
  ) {
    throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
  }
  return {
    paymentSessionId: providerOrder.payment_session_id,
    orderId
  };
}

router.post('/create-order', protect, referenceValidators, validate, catchAsync(async (req, res) => {
  const { referenceType, referenceId, phone: requestedPhone } = req.body;
  if (!mongoose.isValidObjectId(referenceId)) throw new ApiError(400, 'Invalid payment reference');
  const record = await findOwnedRecord(referenceType, referenceId, req.user._id);
  assertRecordCanBePaid(referenceType, record);
  if (isPaid(referenceType, record)) {
    return res.json({ alreadyPaid: true });
  }

  assertCashfreeConfigured();
  const phone = await getPhoneNumber(req.user, requestedPhone);
  const amount = cashfreeAmount(references[referenceType].amount(record));
  let currentOrderId = record.cashfreeOrderId;
  let existingProviderOrder = null;
  let reuseReservedOrderId = false;

  if (currentOrderId) {
    try {
      existingProviderOrder = await cashfreeRequest(
        'GET',
        `/orders/${encodeURIComponent(currentOrderId)}`,
        { operation: 'get order before retry' }
      );
      assertProviderOrder(existingProviderOrder, currentOrderId, amount);
    } catch (error) {
      if (!(error instanceof CashfreeRequestError) || error.providerStatus !== 404) throw error;
      reuseReservedOrderId = true;
    }

    if (existingProviderOrder?.order_status === 'PAID') {
      const payments = await getProviderPayments(currentOrderId);
      const reconciled = await reconcilePaidOrder(
        referenceType,
        record,
        currentOrderId,
        amount,
        existingProviderOrder,
        payments
      );
      if (reconciled) return res.json({ alreadyPaid: true });
      throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
    } else if (existingProviderOrder?.order_status === 'ACTIVE') {
      const payments = await getProviderPayments(currentOrderId);
      const reconciled = await reconcilePaidOrder(
        referenceType,
        record,
        currentOrderId,
        amount,
        existingProviderOrder,
        payments
      );
      if (reconciled) return res.json({ alreadyPaid: true });

      const latestPayment = getLatestPayment(payments);
      if (
        !latestPayment ||
        !['FAILED', 'USER_DROPPED', 'CANCELLED', 'VOID'].includes(latestPayment.payment_status)
      ) {
        if (
          typeof existingProviderOrder.payment_session_id !== 'string' ||
          !existingProviderOrder.payment_session_id
        ) {
          throw new ApiError(502, 'Online payment service is temporarily unavailable. Please try again.');
        }
        return res.json({
          paymentSessionId: existingProviderOrder.payment_session_id,
          orderId: currentOrderId
        });
      }
    }
  }

  const orderId = reuseReservedOrderId
    ? currentOrderId
    : nextCashfreeOrderId(record);
  const result = await createProviderOrder(
    referenceType,
    record,
    orderId,
    amount,
    phone,
    req.user,
    !reuseReservedOrderId
  );
  res.json(result);
}));

router.post('/verify', protect, referenceValidators, validate, catchAsync(async (req, res) => {
  const { referenceType, referenceId } = req.body;
  if (!mongoose.isValidObjectId(referenceId)) throw new ApiError(400, 'Invalid payment reference');
  const record = await findOwnedRecord(referenceType, referenceId, req.user._id);
  if (isPaid(referenceType, record)) {
    return res.json(paymentResponse(referenceType, record, true));
  }
  assertRecordCanBePaid(referenceType, record);
  if (!record.cashfreeOrderId) throw new ApiError(409, 'Payment has not been started for this order');

  const orderId = record.cashfreeOrderId;
  const expectedAmount = cashfreeAmount(references[referenceType].amount(record));
  const providerOrder = await cashfreeRequest(
    'GET',
    `/orders/${encodeURIComponent(orderId)}`,
    { operation: 'verify order' }
  );
  assertProviderOrder(providerOrder, orderId, expectedAmount);
  const payments = await getProviderPayments(orderId);
  const payment = findSuccessfulPayment(payments, orderId, expectedAmount);
  if (providerOrder.order_status !== 'PAID' || !payment) {
    throw new ApiError(409, 'Payment is not confirmed yet. You can retry payment.');
  }

  await markRecordPaid(referenceType, record, orderId, payment.cf_payment_id);
  res.json(paymentResponse(referenceType, record));
}));

router.post('/webhook', catchAsync(async (req, res) => {
  const signature = req.get('x-webhook-signature');
  const timestamp = req.get('x-webhook-timestamp');
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!secretKey) throw new ApiError(503, 'Online payments are not configured');
  if (!Buffer.isBuffer(req.body)) throw new ApiError(400, 'Invalid webhook request');

  if (!isCashfreeWebhookSignatureValid(signature, timestamp, req.body, secretKey)) {
    throw new ApiError(400, 'Invalid webhook signature');
  }

  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid webhook request');
  }

  const orderId = event?.data?.order?.order_id;
  const payment = event?.data?.payment;
  if (typeof orderId !== 'string' || !payment || typeof payment.payment_status !== 'string') {
    throw new ApiError(400, 'Invalid webhook request');
  }
  if (event.type !== 'PAYMENT_SUCCESS_WEBHOOK' || payment.payment_status !== 'SUCCESS') {
    return res.json({ received: true });
  }

  const parsedOrderId = parseCashfreeOrderId(orderId);
  if (!parsedOrderId) throw new ApiError(404, 'Payment record not found');
  let type;
  let record;
  for (const [referenceType, { Model }] of Object.entries(references)) {
    const candidate = await Model.findById(parsedOrderId.referenceId);
    if (candidate && Number(candidate.cashfreeAttemptCount || 0) >= parsedOrderId.attempt) {
      record = candidate;
      type = referenceType;
      break;
    }
  }
  if (!record) throw new ApiError(404, 'Payment record not found');

  const expectedAmount = cashfreeAmount(references[type].amount(record));
  if (
    event.data.order.order_currency !== PAYMENT_CURRENCY ||
    payment.payment_currency !== PAYMENT_CURRENCY ||
    payment.order_id !== orderId ||
    !amountMatches(event.data.order.order_amount, expectedAmount) ||
    !amountMatches(payment.order_amount, expectedAmount) ||
    !amountMatches(payment.payment_amount, expectedAmount) ||
    typeof payment.cf_payment_id !== 'string' ||
    !payment.cf_payment_id
  ) {
    throw new ApiError(400, 'Webhook payment does not match this order');
  }

  await markRecordPaid(type, record, orderId, payment.cf_payment_id);
  res.json({ received: true });
}));

export default router;
