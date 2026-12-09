export function evaluateProductReviewPolicy({
  isOwner = false,
  alreadyReviewed = false,
  hasDeliveredOrder = false
}) {
  if (isOwner) {
    return { allowed: false, reason: 'You cannot review your own product' };
  }

  if (alreadyReviewed) {
    return {
      allowed: false,
      alreadyReviewed: true,
      reason: 'You have already reviewed this product'
    };
  }

  return { allowed: true, isVerifiedPurchase: Boolean(hasDeliveredOrder) };
}
