import { body, param } from 'express-validator';

// WHERE USED: POST /api/reviews — customer creates a product review
// (protect + validate in reviews.js).
// HOW USED: body chain — required product id, rating 1–5, comment 5–1000 chars;
// optional title ≤ 100 chars and image URL strings.
export const createReviewValidators = [
  body('product')
    .notEmpty().withMessage('Product id is required').bail()
    .isMongoId().withMessage('Product id must be a valid id'),
  body('rating')
    .notEmpty().withMessage('Rating is required').bail()
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be a whole number from 1 to 5')
    .toInt(),
  body('comment')
    .notEmpty().withMessage('Comment is required').bail()
    .isString().withMessage('Comment must be a string').bail()
    .trim()
    .isLength({ min: 5, max: 1000 }).withMessage('Comment must be between 5 and 1000 characters'),
  body('title')
    .optional({ values: 'falsy' })
    .isString().withMessage('Title must be a string').bail()
    .trim()
    .isLength({ max: 100 }).withMessage('Title cannot be longer than 100 characters'),
  body('images')
    .optional()
    .isArray().withMessage('Images must be an array'),
  body('images.*')
    .isString().withMessage('Images must contain only string urls'),
  // HOW USED: reject client-supplied ownership fields — artisan is derived
  // server-side from the product, and workshop reviews are not supported.
  body('artisan')
    .optional()
    .custom(() => false).withMessage('Artisan is set by the server and cannot be sent'),
  body('workshop')
    .optional()
    .custom(() => false).withMessage('Workshop reviews are not supported')
];

// WHERE USED: GET /api/reviews/product/:productId and
// GET /api/reviews/product/:productId/can-review.
// HOW USED: param chain — :productId must be a valid MongoId.
export const productIdParamValidators = [
  param('productId')
    .isMongoId().withMessage('Product id must be a valid id')
];

// WHERE USED: GET /api/reviews/artisan/:artisanId (reviews.js listArtisanReviews).
// HOW USED: param chain — :artisanId must be a valid MongoId.
export const artisanIdParamValidators = [
  param('artisanId')
    .isMongoId().withMessage('Artisan id must be a valid id')
];

// WHERE USED: PATCH /api/reviews/:id — admin approves or hides a review
// (protect + adminOnly + validate in reviews.js).
// HOW USED: body chain — required isApproved boolean coerced with toBoolean().
export const moderateReviewValidators = [
  body('isApproved')
    .notEmpty().withMessage('isApproved is required').bail()
    .isBoolean().withMessage('isApproved must be a boolean')
    .toBoolean()
];
