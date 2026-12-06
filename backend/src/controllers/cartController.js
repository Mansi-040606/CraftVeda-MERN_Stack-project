import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Artisan from '../models/Artisan.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

const PRODUCT_SELECT = 'name price images stock isActive artisan';
const ARTISAN_SELECT = 'businessName';

// HOW USED: shared by /cart and /wishlist — throws a clear error when the
// product is missing, inactive, or owned by the requesting artisan.
export const assertPurchasable = async (user, productId, listName) => {

  // QUERY: main — load the product to verify existence and availability.
  const product = await Product.findById(productId);

  if (!product) throw new ApiError(404, 'Product not found');
  if (!product.isActive) throw new ApiError(400, 'Product is not available');

  // QUERY: load the caller's artisan profile to enforce the own-product rule.
  const ownProfile = await Artisan.findOne({ user: user._id }).select('_id');

  if (ownProfile && product.artisan && String(product.artisan) === String(ownProfile._id)) {
    throw new ApiError(400, `You cannot add your own product to the ${listName}`);
  }

  return product;
};

// HOW USED: add a line to the user's cart (mutates the user, does NOT save);
// an existing line has its quantity increased. Stock is enforced here.
export const applyCartAdd = (user, product, quantity) => {
  const line = user.cart.find((l) => String(l.product) === String(product._id));
  const newQuantity = (line ? line.quantity : 0) + quantity;

  if (newQuantity > product.stock) {
    throw new ApiError(400, `Insufficient stock for ${product.name}: only ${product.stock} available`);
  }

  if (line) line.quantity = newQuantity;
  else user.cart.push({ product: product._id, quantity });
};

// HOW USED: capture the raw id behind a cart line BEFORE populate — populate
// turns deleted products into null, which would make the line unremovable.
const rawLineId = (value) => {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;
  return value._id ?? null;
};

// HOW USED: build the cart payload sent to /cart and /checkout. Deleted or
// out-of-stock products are KEPT but marked unavailable and excluded from
// totals (never silently removed).
export const buildCart = async (user) => {
  const lineIds = user.cart.map((line) => rawLineId(line.product));

  // QUERY: main — populate cart line products with artisan details on the User.
  await User.populate(user, {
    path: 'cart.product',
    select: PRODUCT_SELECT,
    populate: { path: 'artisan', select: ARTISAN_SELECT }
  });

  let subtotal = 0;
  let availableCount = 0;
  let unavailableCount = 0;

  const items = user.cart.map((line, index) => {
    const product = line.product;
    const productId = lineIds[index];

    let available = true;
    let reason = null;
    let unitPrice = 0;

    if (!product) {
      available = false;
      reason = 'Product no longer exists';
    } else {
      unitPrice = product.price;
      if (!product.isActive) {
        available = false;
        reason = 'Product is no longer available';
      } else if (product.stock < 1) {
        available = false;
        reason = 'Out of stock';
      } else if (product.stock < line.quantity) {
        available = false;
        reason = `Only ${product.stock} available`;
      }
    }

    const lineTotal = available ? unitPrice * line.quantity : 0;
    if (available) {
      subtotal += lineTotal;
      availableCount += 1;
    } else {
      unavailableCount += 1;
    }

    return {
      productId,
      product,
      quantity: line.quantity,
      unitPrice,
      lineTotal,
      available,
      reason
    };
  });

  return { items, subtotal, availableCount, unavailableCount };
};

// WHERE USED: GET /api/cart — /cart page and /checkout summary.
// HOW USED: returns the logged-in user's populated cart with availability flags.
export const getCart = catchAsync(async (req, res) => {
  const cart = await buildCart(req.user);
  res.json({ success: true, ...cart });
});

// WHERE USED: POST /api/cart — "Add to cart" on /product/:id and /products.
// HOW USED: validates the product, applies the line (merge or new), saves the
// user, then returns the rebuilt cart.
export const addToCart = catchAsync(async (req, res) => {
  const { productId } = req.body;
  const quantity = Number(req.body.quantity);

  const product = await assertPurchasable(req.user, productId, 'cart');
  applyCartAdd(req.user, product, quantity);

  // QUERY: main — persist the updated cart lines on the User document.
  await req.user.save();

  const cart = await buildCart(req.user);
  res.json({ success: true, message: 'Added to cart', ...cart });
});

// WHERE USED: PUT /api/cart/:productId — quantity stepper on /cart.
// HOW USED: quantity 0 or less removes the line; otherwise the product is
// re-validated against stock, the line is set or added, then saved.
export const setCartQuantity = catchAsync(async (req, res) => {
  const { productId } = req.params;
  const quantity = Number(req.body.quantity);

  const lineIndex = req.user.cart.findIndex((l) => String(l.product) === String(productId));

  if (quantity <= 0) {
    if (lineIndex >= 0) req.user.cart.splice(lineIndex, 1);

    // QUERY: persist the cart after the removal (or no-op when absent).
    await req.user.save();

    const cart = await buildCart(req.user);
    return res.json({
      success: true,
      message: lineIndex >= 0 ? 'Item removed from cart' : 'Product was not in your cart',
      ...cart
    });
  }

  const product = await assertPurchasable(req.user, productId, 'cart');
  if (quantity > product.stock) {
    throw new ApiError(400, `Insufficient stock for ${product.name}: only ${product.stock} available`);
  }

  if (lineIndex >= 0) req.user.cart[lineIndex].quantity = quantity;
  else req.user.cart.push({ product: product._id, quantity });

  // QUERY: main — persist the new quantity on the User document.
  await req.user.save();

  const cart = await buildCart(req.user);
  res.json({ success: true, message: 'Cart updated', ...cart });
});

// WHERE USED: DELETE /api/cart/:productId — remove button on /cart.
// HOW USED: 404 when the line is absent, otherwise splices it out and saves.
export const removeCartItem = catchAsync(async (req, res) => {
  const lineIndex = req.user.cart.findIndex((l) => String(l.product) === String(req.params.productId));
  if (lineIndex === -1) throw new ApiError(404, 'Product is not in your cart');

  req.user.cart.splice(lineIndex, 1);

  // QUERY: main — persist the cart with the line removed.
  await req.user.save();

  const cart = await buildCart(req.user);
  res.json({ success: true, message: 'Item removed from cart', ...cart });
});

// WHERE USED: DELETE /api/cart — "Clear cart" button on /cart.
// HOW USED: empties the cart array, saves, and returns the empty payload.
export const clearCart = catchAsync(async (req, res) => {
  req.user.cart = [];

  // QUERY: main — persist the emptied cart on the User document.
  await req.user.save();

  const cart = await buildCart(req.user);
  res.json({ success: true, message: 'Cart cleared', ...cart });
});
