import crypto from 'node:crypto';

export const PAYMENT_CURRENCY = 'INR';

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

export function parsePaymentReceipt(receipt) {
  if (typeof receipt !== 'string') return null;
  const match = /^(order|donation|workshop)_([a-f\d]{24})$/i.exec(receipt);
  if (!match) return null;

  return { referenceType: match[1].toLowerCase(), referenceId: match[2] };
}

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
