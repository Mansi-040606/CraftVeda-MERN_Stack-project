import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateProductReviewPolicy } from '../src/utils/productReviewPolicy.js';

test('allows a signed-in user without a purchase and does not mark the review verified', () => {
  assert.deepEqual(
    evaluateProductReviewPolicy({ hasDeliveredOrder: false }),
    { allowed: true, isVerifiedPurchase: false }
  );
});

test('marks reviews verified when the user has a delivered order', () => {
  assert.deepEqual(
    evaluateProductReviewPolicy({ hasDeliveredOrder: true }),
    { allowed: true, isVerifiedPurchase: true }
  );
});

test('prevents users from reviewing their own products', () => {
  assert.equal(evaluateProductReviewPolicy({ isOwner: true }).allowed, false);
});

test('prevents a second review from the same user for a product', () => {
  const result = evaluateProductReviewPolicy({ alreadyReviewed: true });

  assert.equal(result.allowed, false);
  assert.equal(result.alreadyReviewed, true);
});
