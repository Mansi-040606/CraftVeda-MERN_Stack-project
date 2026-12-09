import express from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createReviewValidators,
  productIdParamValidators,
  artisanIdParamValidators,
  moderateReviewValidators
} from '../validators/reviewValidators.js';
import {
  listReviews,
  moderateReview,
  listProductReviews,
  listArtisanReviews,
  checkCanReview,
  createReview,
  markHelpful
} from '../controllers/reviewController.js';

// UI USED IN:
// /product/:id and /artisan/:id review sections; /admin/reviews moderation page;
// "helpful" button and can-review gate on product detail.
// HOW USED: protect = logged-in users for write/own checks; adminOnly for the
// moderation pair; express-validator + validate on every param/body; handlers
// are reviewController wrappers (DB queries live there).
const router = express.Router();

// WHERE USED: GET /api/reviews — /admin/reviews list (paginated, all statuses).
// HOW USED: protect + adminOnly; listReviews controller.
router.get('/', protect, adminOnly, listReviews);

// WHERE USED: PATCH /api/reviews/:id — approve/hide actions on /admin/reviews.
// HOW USED: protect + adminOnly + moderateReviewValidators + validate;
// moderateReview controller updates status.
router.patch('/:id', protect, adminOnly, moderateReviewValidators, validate, moderateReview);

// WHERE USED: GET /api/reviews/product/:productId — review list on /product/:id.
// HOW USED: public (no auth); productIdParamValidators + validate; approved only.
router.get('/product/:productId', productIdParamValidators, validate, listProductReviews);

// WHERE USED: GET /api/reviews/product/:productId/can-review — /product/:id
// "write a review" eligibility check and verified-purchase status.
// HOW USED: protect + productIdParamValidators + validate; prevents own and duplicate reviews.
router.get('/product/:productId/can-review', protect, productIdParamValidators, validate, checkCanReview);

// WHERE USED: GET /api/reviews/artisan/:artisanId — review list on /artisan/:id.
// HOW USED: public; artisanIdParamValidators + validate; approved only.
router.get('/artisan/:artisanId', artisanIdParamValidators, validate, listArtisanReviews);

// WHERE USED: POST /api/reviews — review form submit on /product/:id or /artisan/:id.
// HOW USED: protect + createReviewValidators + validate; delivered orders earn a verified badge.
router.post('/', protect, createReviewValidators, validate, createReview);

// WHERE USED: PUT /api/reviews/:id/helpful — "Helpful" toggle on review cards.
// HOW USED: protect only (no extra validators); markHelpful controller.
router.put('/:id/helpful', protect, markHelpful);

export default router;
