import User from '../models/User.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import { assertPurchasable, applyCartAdd, buildCart } from './cartController.js';

const PRODUCT_SELECT = 'name price images stock isActive artisan';
const ARTISAN_SELECT = 'businessName';

// HOW USED: populate the wishlist id list with product + artisan details and
// drop ids of products that no longer exist.
const buildWishlist = async (user) => {

  // QUERY: main — populate wishlist product ids stored on the User document.
  await User.populate(user, {
    path: 'wishlist',
    select: PRODUCT_SELECT,
    populate: { path: 'artisan', select: ARTISAN_SELECT }
  });

  const items = user.wishlist.filter(Boolean);
  return { items, total: items.length };
};

// WHERE USED: GET /api/wishlist — /wishlist page.
// HOW USED: returns the logged-in user's populated wishlist payload.
export const getWishlist = catchAsync(async (req, res) => {
  const wishlist = await buildWishlist(req.user);
  res.json({ success: true, ...wishlist });
});

// WHERE USED: POST /api/wishlist/:productId — wishlist button on /product/:id.
// HOW USED: verifies the product is purchasable, appends its id only when not
// already present, saves, then rebuilds the wishlist payload.
export const addToWishlist = catchAsync(async (req, res) => {
  const { productId } = req.params;

  const product = await assertPurchasable(req.user, productId, 'wishlist');

  const alreadyWishlisted = req.user.wishlist.some((id) => String(id) === String(product._id));
  if (!alreadyWishlisted) {
    req.user.wishlist.push(product._id);

    // QUERY: main — persist the new wishlist id on the User document.
    await req.user.save();
  }

  const wishlist = await buildWishlist(req.user);
  res.json({
    success: true,
    message: alreadyWishlisted ? 'Product is already in your wishlist' : 'Added to wishlist',
    ...wishlist
  });
});

// WHERE USED: DELETE /api/wishlist/:productId — remove button on /wishlist.
// HOW USED: 404 when the id is not wishlisted, otherwise splices it out,
// saves, and returns the rebuilt wishlist.
export const removeFromWishlist = catchAsync(async (req, res) => {
  const { productId } = req.params;

  const index = req.user.wishlist.findIndex((id) => String(id) === String(productId));
  if (index === -1) throw new ApiError(404, 'Product is not in your wishlist');

  req.user.wishlist.splice(index, 1);

  // QUERY: main — persist the removed wishlist id on the User document.
  await req.user.save();

  const wishlist = await buildWishlist(req.user);
  res.json({ success: true, message: 'Removed from wishlist', ...wishlist });
});

// WHERE USED: POST /api/wishlist/:productId/move-to-cart — move button on
// /wishlist (and product-detail quick actions).
// HOW USED: checks wishlist membership, validates the product for the cart,
// applies the cart line, removes the wishlist entry, then saves once — a
// failed move (e.g. out of stock) leaves the wishlist untouched.
export const moveToCart = catchAsync(async (req, res) => {
  const { productId } = req.params;
  const quantity = Number(req.body.quantity || 1);

  const inWishlist = req.user.wishlist.some((id) => String(id) === String(productId));
  if (!inWishlist) throw new ApiError(404, 'Product is not in your wishlist');

  const product = await assertPurchasable(req.user, productId, 'cart');
  applyCartAdd(req.user, product, quantity);

  const index = req.user.wishlist.findIndex((id) => String(id) === String(productId));
  req.user.wishlist.splice(index, 1);

  // QUERY: main — persist cart addition and wishlist removal in one save.
  await req.user.save();

  const cart = await buildCart(req.user);
  const wishlist = await buildWishlist(req.user);

  res.json({
    success: true,
    message: 'Moved to cart',
    cart,
    wishlist
  });
});
