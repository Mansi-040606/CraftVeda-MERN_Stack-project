import express from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  addToCartValidators,
  setCartQuantityValidators,
  productIdParamValidators
} from '../validators/cartValidators.js';
import {
  getCart,
  addToCart,
  setCartQuantity,
  removeCartItem,
  clearCart
} from '../controllers/cartController.js';

// UI USED IN:
// /cart page and /checkout (reads cart totals). Cart lives inside the
// logged-in User document; product checks (active, stock, not-own-product)
// happen in cartController.
// HOW USED: router-wide protect + allowRoles gate; per-route express-validator
// chains run through validate; handlers are thin controller wrappers.
const router = express.Router();

// WHERE USED: applies to every /api/cart route below — /cart and /checkout.
// HOW USED: router-level protect + allowRoles('CUSTOMER', 'ARTISAN') gate;
// cart is only for shoppers (admins do not shop).
router.use(protect, allowRoles('CUSTOMER', 'ARTISAN'));

// WHERE USED: GET /api/cart — /cart page load and /checkout cart summary.
// HOW USED: protect + role gate only; getCart controller populates cart items.
router.get('/', getCart);

// WHERE USED: POST /api/cart — "Add to cart" button on /product/:id and /products cards.
// HOW USED: protect + role gate + addToCartValidators + validate; controller verifies stock.
router.post('/', addToCartValidators, validate, addToCart);

// WHERE USED: PUT /api/cart/:productId — quantity stepper on /cart.
// HOW USED: protect + role gate + setCartQuantityValidators (productId + quantity) + validate.
router.put('/:productId', setCartQuantityValidators, validate, setCartQuantity);

// WHERE USED: DELETE /api/cart/:productId — remove-item button on /cart.
// HOW USED: protect + role gate + productIdParamValidators + validate.
router.delete('/:productId', productIdParamValidators, validate, removeCartItem);

// WHERE USED: DELETE /api/cart — "Clear cart" button on /cart.
// HOW USED: protect + role gate only; controller empties the user's cart array.
router.delete('/', clearCart);

export default router;
