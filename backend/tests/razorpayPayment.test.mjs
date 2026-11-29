import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  amountInPaise,
  isCapturedPayment,
  isValidPaymentSignature,
  parsePaymentReceipt
} from '../src/utils/razorpayPayment.js';

test('converts positive rupee amounts to paise safely', () => {
  assert.equal(amountInPaise(1), 100);
  assert.equal(amountInPaise(1.005), 101);
  assert.equal(amountInPaise('25.50'), 2550);
});

test('rejects invalid or unrepresentable payment amounts', () => {
  for (const value of [0, -1, NaN, Infinity, 'not-money', 0.001, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => amountInPaise(value), RangeError);
  }
});

test('validates Razorpay signatures without accepting modified input', () => {
  const orderId = 'order_123';
  const paymentId = 'pay_456';
  const secret = 'test-secret';
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(isValidPaymentSignature(orderId, paymentId, signature, secret), true);
  assert.equal(isValidPaymentSignature(orderId, paymentId, `${signature.slice(0, -1)}0`, secret), false);
  assert.equal(isValidPaymentSignature(orderId, paymentId, 'not-a-signature', secret), false);
});

test('only parses supported payment receipts with Mongo object ids', () => {
  assert.deepEqual(parsePaymentReceipt(`order_${'a'.repeat(24)}`), {
    referenceType: 'order',
    referenceId: 'a'.repeat(24)
  });
  assert.deepEqual(parsePaymentReceipt(`WORKSHOP_${'B'.repeat(24)}`), {
    referenceType: 'workshop',
    referenceId: 'B'.repeat(24)
  });
  assert.equal(parsePaymentReceipt('order_not-an-id'), null);
  assert.equal(parsePaymentReceipt('unknown_0123456789abcdef01234567'), null);
});

test('accepts only a captured payment matching the expected order, amount, and currency', () => {
  const expected = {
    paymentId: 'pay_123',
    orderId: 'order_123',
    amount: 1250,
    currency: 'INR'
  };
  const payment = {
    id: 'pay_123',
    order_id: 'order_123',
    amount: 1250,
    currency: 'INR',
    status: 'captured'
  };

  assert.equal(isCapturedPayment(payment, expected), true);
  assert.equal(isCapturedPayment({ ...payment, status: 'authorized' }, expected), false);
  assert.equal(isCapturedPayment({ ...payment, amount: 1200 }, expected), false);
});
