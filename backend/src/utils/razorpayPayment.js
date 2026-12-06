import crypto from 'node:crypto';

// WHERE USED: routes/payments.js (Razorpay order create, capture, webhook and
// verify handlers) and tests/razorpayPayment.test.mjs.
// HOW USED: pure helpers for Razorpay — rupees→paise conversion, HMAC-SHA256
// payment signature verification, receipt parsing (order/donation/workshop
// reference) and captured-payment equality checks.

// HOW USED: fixed currency for every Razorpay amount/signature check.
export const PAYMENT_CURRENCY = 'INR';

// HOW USED: converts a rupee amount to integer paise; throws RangeError on
// non-positive or unsafe values so bad input never reaches Razorpay.
export function amountInPaise(amount) {
  const rupees = Number(amount);
  if (!Number.isFinite(rupees) || rupees <= 0) {
    throw new RangeError('Payment amount must be a positive number');
  }

  const paise = Math.round((rupees + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new RangeError('Payment amount is outside the supported range');
  }

  return paise;
}

// HOW USED: timing-safe HMAC-SHA256 comparison of orderId|paymentId against
// the webhook signature; false on any malformed input.
export function isValidPaymentSignature(orderId, paymentId, signature, secret) {
  if (
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string' ||
    typeof secret !== 'string' ||
    !/^[a-f\d]{64}$/i.test(signature)
  ) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const provided = Buffer.from(signature, 'hex');

  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

// HOW USED: extracts { referenceType, referenceId } from a Razorpay receipt
// string (order_<id> | donation_<id> | workshop_<id>); null when unparseable.
export function parsePaymentReceipt(receipt) {
  if (typeof receipt !== 'string') return null;
  const match = /^(order|donation|workshop)_([a-f\d]{24})$/i.exec(receipt);
  if (!match) return null;

  return { referenceType: match[1].toLowerCase(), referenceId: match[2] };
}

// HOW USED: true only when the fetched Razorpay payment matches the expected
// id, order, amount, currency AND status === 'captured'.
export function isCapturedPayment(payment, {
  paymentId,
  orderId,
  amount,
  currency = PAYMENT_CURRENCY
}) {
  return Boolean(
    payment &&
    payment.id === paymentId &&
    payment.order_id === orderId &&
    payment.amount === amount &&
    payment.currency === currency &&
    payment.status === 'captured'
  );
}
