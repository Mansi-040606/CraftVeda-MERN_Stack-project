import express from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  wishlistProductIdValidators,
  moveToCartValidators
} from '../validators/wishlistValidators.js';
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  moveToCart
} from '../controllers/wishlistController.js';

// UI USED IN:
// /wishlist page and wishlist heart buttons on /products, /product/:id.
// HOW USED: router-wide protect + allowRoles gate; per-route express-validator
// chains through validate; wishlist ids live on User.wishlist and are
// populated to full product docs inside wishlistController.
const router = express.Router();

// WHERE USED: applies to every /api/wishlist route below — /wishlist page and
// wishlist toggles on /products, /product/:id.
// HOW USED: router-level protect + allowRoles('CUSTOMER', 'ARTISAN') gate;
// wishlist is only for shoppers (admins do not shop).
router.use(protect, allowRoles('CUSTOMER', 'ARTISAN'));

// WHERE USED: GET /api/wishlist — /wishlist page load.
// HOW USED: protect + role gate only; getWishlist controller populates products.
router.get('/', getWishlist);

// WHERE USED: POST /api/wishlist/:productId — wishlist toggle on /product/:id.
// HOW USED: protect + role gate + wishlistProductIdValidators + validate.
router.post('/:productId', wishlistProductIdValidators, validate, addToWishlist);

// WHERE USED: DELETE /api/wishlist/:productId — remove button on /wishlist.
// HOW USED: protect + role gate + wishlistProductIdValidators + validate.
router.delete('/:productId', wishlistProductIdValidators, validate, removeFromWishlist);

// WHERE USED: POST /api/wishlist/:productId/move-to-cart — "Move to cart"
// button on /wishlist.
// HOW USED: protect + role gate + moveToCartValidators (product + quantity) + validate;
// controller moves the item into the User cart and drops it from the wishlist.
router.post('/:productId/move-to-cart', moveToCartValidators, validate, moveToCart);

export default router;
