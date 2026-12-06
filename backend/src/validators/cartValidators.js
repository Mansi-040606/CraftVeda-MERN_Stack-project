import { body, param } from 'express-validator';

// WHERE USED: POST /api/cart — add an item to the cart (cart.js addToCart).
// HOW USED: body chain — required MongoId productId and int quantity ≥ 1 (toInt).
export const addToCartValidators = [
  body('productId')
    .notEmpty().withMessage('Product id is required').bail()
    .isMongoId().withMessage('Product id must be a valid id'),
  body('quantity')
    .notEmpty().withMessage('Quantity is required').bail()
    .isInt({ min: 1 }).withMessage('Quantity must be an integer of at least 1')
    .toInt()
];

// WHERE USED: PUT /api/cart/:productId — set the quantity (cart.js setCartQuantity).
// HOW USED: param id must be a MongoId; quantity is any integer (toInt) because
// 0 or less removes the item, so negatives are allowed here.
export const setCartQuantityValidators = [
  param('productId')
    .isMongoId().withMessage('Product id must be a valid id'),
  body('quantity')
    .notEmpty().withMessage('Quantity is required').bail()
    .isInt().withMessage('Quantity must be an integer')
    .toInt()
];

// WHERE USED: DELETE /api/cart/:productId — remove one cart line
// (cart.js removeCartItem).
// HOW USED: param chain — :productId must be a valid MongoId.
export const productIdParamValidators = [
  param('productId')
    .isMongoId().withMessage('Product id must be a valid id')
];
