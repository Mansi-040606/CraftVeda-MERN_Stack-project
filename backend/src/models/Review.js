import mongoose from 'mongoose';

// WHERE USED: controllers/reviewController.js (create/update/list/moderate,
// product & artisan rating aggregates) mounted by routes/reviews.js.
// HOW USED: review schema — polymorphic target (product / workshop / artisan),
// rating + comment, verified-purchase and moderation flags, helpful votes.

const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  workshop: { type: mongoose.Schema.Types.ObjectId, ref: 'Workshop' },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: 'Artisan' },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, maxlength: 100 },
  comment: { type: String, maxlength: 1000 },
  images: [{ type: String }],
  isVerifiedPurchase: { type: Boolean, default: false },
  isApproved: { type: Boolean, default: true },
  helpful: { type: Number, default: 0 },
  helpfulBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: product review list sorted newest-first.
reviewSchema.index({ product: 1, createdAt: -1 });

// HOW USED: artisan review listings.
reviewSchema.index({ artisan: 1 });

// HOW USED: rating-sort/moderation queries.
reviewSchema.index({ rating: -1 });

// HOW USED: one review per user per product, enforced at the DB level as well
// as in the controller; partialFilterExpression leaves workshop-only reviews
// (product null) unconstrained. Verified safe: craftveda and craftveda_dev had
// 0 reviews (hence 0 duplicate pairs) before this index was added.
reviewSchema.index(
  { user: 1, product: 1 },
  { unique: true, partialFilterExpression: { product: { $type: 'objectId' } } }
);

const Review = mongoose.model('Review', reviewSchema);
export default Review;
