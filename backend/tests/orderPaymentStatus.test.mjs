import test from 'node:test';
import assert from 'node:assert/strict';
import { updatePaymentStatusForDelivery } from '../src/utils/orderPaymentStatus.js';

test('marks a pending cash-on-delivery order paid when delivered', () => {
  const order = { paymentMethod: 'cod', paymentStatus: 'pending' };

  assert.equal(updatePaymentStatusForDelivery(order, 'delivered'), 'paid');
});

test('does not mark an unpaid online order paid when delivered', () => {
  const order = { paymentMethod: 'upi', paymentStatus: 'pending' };

  assert.equal(updatePaymentStatusForDelivery(order, 'delivered'), 'pending');
});

test('treats a legacy order without a payment method as COD', () => {
  const order = { paymentStatus: 'pending' };

  assert.equal(updatePaymentStatusForDelivery(order, 'delivered'), 'paid');
});

test('preserves non-pending payment statuses on delivery', () => {
  const order = { paymentMethod: 'cod', paymentStatus: 'failed' };

  assert.equal(updatePaymentStatusForDelivery(order, 'delivered'), 'failed');
});

test('does not change COD payment status before delivery', () => {
  const order = { paymentMethod: 'cod', paymentStatus: 'pending' };

  assert.equal(updatePaymentStatusForDelivery(order, 'shipped'), 'pending');
});
