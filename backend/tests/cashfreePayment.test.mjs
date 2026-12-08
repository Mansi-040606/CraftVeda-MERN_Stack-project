import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  cashfreeAmount,
  isCashfreeWebhookSignatureValid,
  nextCashfreeOrderId,
  parseCashfreeOrderId
} from '../src/utils/cashfreePayment.js';

test('formats positive amounts to safe INR paise precision', () => {
  assert.equal(cashfreeAmount(1), 1);
  assert.equal(cashfreeAmount(1.005), 1.01);
  assert.equal(cashfreeAmount('25.50'), 25.5);
  for (const value of [0, -1, NaN, Infinity, 'not-money', 0.001, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => cashfreeAmount(value), /Order amount is invalid/);
  }
});

test('generates and parses deterministic per-record attempt ids', () => {
  const record = {
    _id: '0123456789abcdef01234567',
    cashfreeAttemptCount: 2
  };
  assert.equal(nextCashfreeOrderId(record), 'cv_0123456789abcdef01234567_3');
  assert.deepEqual(parseCashfreeOrderId('cv_0123456789abcdef01234567_3'), {
    referenceId: record._id,
    attempt: 3
  });
  assert.equal(parseCashfreeOrderId('not-a-cashfree-order'), null);
});

test('verifies Cashfree signatures against the exact raw body and timestamp', () => {
  const timestamp = '1785401067911';
  const rawBody = Buffer.from('{"order_amount":170.00}');
  const secret = 'cashfree-test-secret';
  const signature = crypto
    .createHmac('sha256', secret)
    .update(timestamp)
    .update(rawBody)
    .digest('base64');

  assert.equal(isCashfreeWebhookSignatureValid(signature, timestamp, rawBody, secret), true);
  assert.equal(isCashfreeWebhookSignatureValid(signature, timestamp, Buffer.from('{}'), secret), false);
  assert.equal(isCashfreeWebhookSignatureValid(signature, 'invalid', rawBody, secret), false);
  assert.equal(isCashfreeWebhookSignatureValid('bad-signature', timestamp, rawBody, secret), false);
});
