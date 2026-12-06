import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Product from '../models/Product.js';
import Artisan from '../models/Artisan.js';
import Order from '../models/Order.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

const round2 = (value) => Math.round(value * 100) / 100;

// HOW USED: recompute a product's approved-review average + count from the
// reviews themselves (never incrementing, so hide/approve stays consistent).
// Called after create and moderate so product cards always show fresh ratings.
export const recalcProductRating = async (productId) => {
  if (!productId) return;
  const id = new mongoose.Types.ObjectId(String(productId));

  // QUERY: main — approved reviews for this product; group to get average and count.
  const [agg] = await Review.aggregate([
    { $match: { product: id, isApproved: true } },
    { $group: { _id: '$product', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);

  // QUERY: save the recalculated rating/count into the Product document.
  await Product.updateOne(
    { _id: id },
    { $set: { averageRating: agg ? round2(agg.average) : 0, reviewCount: agg ? agg.count : 0 } }
  );
};

// HOW USED: same recompute for the artisan behind those reviews (reviews carry
// a derived `artisan` id).
export const recalcArtisanRating = async (artisanId) => {
  if (!artisanId) return;
  const id = new mongoose.Types.ObjectId(String(artisanId));

  // QUERY: main — approved reviews for this artisan; group to get average and count.
  const [agg] = await Review.aggregate([
    { $match: { artisan: id, isApproved: true } },
    { $group: { _id: '$artisan', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);

  // QUERY: save the recalculated rating/count into the Artisan profile.
  await Artisan.updateOne(
    { _id: id },
    { $set: { rating: agg ? round2(agg.average) : 0, reviewCount: agg ? agg.count : 0 } }
  );
};

// HOW USED: single source of truth for "may this user review this product?" —
// shared by POST / and GET /product/:id/can-review so both always agree.
const evaluateReviewability = async (userId, product) => {

  // QUERY: check whether the logged-in user owns this product via Artisan profile.
  const ownProfile = await Artisan.findOne({ user: userId }).select('_id');

  if (ownProfile && product.artisan.equals(ownProfile._id)) {
    return { allowed: false, reason: 'You cannot review your own product' };
  }

  // QUERY: prevent a second review by the same user for this product.
  const existing = await Review.findOne({ user: userId, product: product._id }).select('_id');

  if (existing) {
    return {
      allowed: false,
      alreadyReviewed: true,
      reason: 'You have already reviewed this product'
    };
  }

  // QUERY: allow review only after the customer's order was delivered.
  const received = await Order.exists({
    user: userId,
    orderStatus: 'delivered',
    'items.product': product._id
  });

  if (!received) {
    return {
      allowed: false,
      reason: 'You can review this product once your order for it has been delivered'
    };
  }

  return { allowed: true };
};

// WHERE USED: GET /api/reviews — /admin/reviews moderation list.
// HOW USED: optional isApproved filter, paginated, populates user/product/artisan names.
export const listReviews = catchAsync(async (req, res) => {
  const { page = 1, limit = 20, isApproved } = req.query;
  const query = {};
  if (isApproved !== undefined && isApproved !== '') query.isApproved = isApproved === 'true';

  // QUERY: main — count reviews for /admin/reviews pagination.
  const total = await Review.countDocuments(query);

  // QUERY: review list with customer, product and artisan names.
  const reviews = await Review.find(query)
    .populate('user', 'name email')
    .populate('product', 'name')
    .populate('artisan', 'businessName')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ success: true, reviews, page: Number(page), pages: Math.ceil(total / limit), total });
});

// WHERE USED: PATCH /api/reviews/:id — /admin/reviews approve / hide buttons.
// HOW USED: loads the review, flips isApproved, saves, then resyncs product
// and artisan rating aggregates.
export const moderateReview = catchAsync(async (req, res) => {

  // QUERY: main — fetch the review being moderated.
  const review = await Review.findById(req.params.id);

  if (!review) throw new ApiError(404, 'Review not found');

  review.isApproved = req.body.isApproved;

  // QUERY: persist the approval flag on the review document.
  await review.save();

  if (review.product) await recalcProductRating(review.product);
  if (review.artisan) await recalcArtisanRating(review.artisan);

  res.json({ success: true, review });
});

// WHERE USED: GET /api/reviews/product/:productId — /product/:id reviews tab.
// HOW USED: public approved reviews only; average computed in-process from the rows.
export const listProductReviews = catchAsync(async (req, res) => {

  // QUERY: main — approved reviews for this product, newest first.
  const reviews = await Review.find({ product: req.params.productId, isApproved: true })
    .populate('user', 'name avatar')
    .sort('-createdAt');

  const averageRating = reviews.length
    ? round2(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length)
    : 0;

  res.json({ success: true, reviews, averageRating, total: reviews.length });
});

// WHERE USED: GET /api/reviews/artisan/:artisanId — /artisan/:id ratings tab.
// HOW USED: public approved reviews only; average computed in-process from the rows.
export const listArtisanReviews = catchAsync(async (req, res) => {

  // QUERY: main — approved reviews for this artisan, newest first.
  const reviews = await Review.find({ artisan: req.params.artisanId, isApproved: true })
    .populate('user', 'name avatar')
    .sort('-createdAt');

  const averageRating = reviews.length
    ? round2(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length)
    : 0;

  res.json({ success: true, reviews, averageRating, total: reviews.length });
});

// WHERE USED: GET /api/reviews/product/:productId/can-review — /product/:id
// decides whether to show the "Write a review" form.
// HOW USED: loads the product, runs the shared reviewability rules, returns
// allowed / reason / alreadyReviewed.
export const checkCanReview = catchAsync(async (req, res) => {

  // QUERY: main — product id + artisan for the ownership check.
  const product = await Product.findById(req.params.productId).select('_id artisan');

  if (!product) throw new ApiError(404, 'Product not found');

  const result = await evaluateReviewability(req.user._id, product);
  res.json({ success: true, ...result });
});

// WHERE USED: POST /api/reviews — review form submit on /product/:id.
// HOW USED: loads the product, runs the shared reviewability rules (403/409
// on failure), creates the verified-purchase review, then resyncs ratings.
export const createReview = catchAsync(async (req, res) => {
  const { product: productId, rating, title, comment, images } = req.body;

  // QUERY: main — product id + artisan for validation and the derived artisan field.
  const product = await Product.findById(productId).select('_id name artisan');

  if (!product) throw new ApiError(404, 'Product not found');

  const result = await evaluateReviewability(req.user._id, product);
  if (!result.allowed) {
    throw new ApiError(result.alreadyReviewed ? 409 : 403, result.reason);
  }

  let review;
  try {

    // QUERY: main — insert the review; artisan is derived from the product.
    review = await Review.create({
      user: req.user._id,
      product: product._id,
      artisan: product.artisan,
      rating,
      title,
      comment,
      images,
      isVerifiedPurchase: true
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(409, 'You have already reviewed this product');
    }
    throw err;
  }

  await recalcProductRating(product._id);
  await recalcArtisanRating(product.artisan);

  res.status(201).json({ success: true, review });
});

// WHERE USED: PUT /api/reviews/:id/helpful — "Helpful" button on /product/:id.
// HOW USED: $addToSet adds the voter once, then helpful count is resynced
// from the array length and saved.
export const markHelpful = catchAsync(async (req, res) => {

  // QUERY: main — add the user id to helpfulBy without duplicates.
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { helpfulBy: req.user._id } },
    { new: true }
  );

  if (!review) throw new ApiError(404, 'Review not found');

  review.helpful = review.helpfulBy.length;

  // QUERY: persist the derived helpful count on the review document.
  await review.save();

  res.json({ success: true, review });
});
