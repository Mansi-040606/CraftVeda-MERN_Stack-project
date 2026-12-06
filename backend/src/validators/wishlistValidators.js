import { body, param } from 'express-validator';

// WHERE USED: POST /api/wishlist/:productId and DELETE /api/wishlist/:productId
// (wishlist.js addToWishlist / removeFromWishlist).
// HOW USED: param chain — :productId must be a valid MongoId.
export const wishlistProductIdValidators = [
  param('productId')
    .isMongoId().withMessage('Product id must be a valid id')
];

// WHERE USED: POST /api/wishlist/:productId/move-to-cart (wishlist.js moveToCart).
// HOW USED: param id must be a MongoId; optional quantity coerced to an int ≥ 1.
export const moveToCartValidators = [
  param('productId')
    .isMongoId().withMessage('Product id must be a valid id'),
  body('quantity')
    .optional()
    .isInt({ min: 1 }).withMessage('Quantity must be an integer of at least 1')
    .toInt()
];
