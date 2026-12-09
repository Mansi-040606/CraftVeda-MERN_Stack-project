import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { reviewService } from '../../services/reviewService';
import { useAuth } from '../../context/AuthContext';
import { errMsg, toast } from '../Toast';
import StarRating from './StarRating';
import ReviewCard from './ReviewCard';
import ReviewForm from './ReviewForm';

// WHERE USED: ProductDetail — the reviews block below the product info.
// HOW USED: takes `productId`; loads the review list + rating summary, checks
// whether the signed-in user may review, renders the summary/filter bars,
// the ReviewForm (when eligible), sign-in CTA, and ReviewCards with Helpful votes.

function ReviewsSection({ productId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({ averageRating: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [canReview, setCanReview] = useState(null);
  const [eligibilityError, setEligibilityError] = useState(null);
  const [filterRating, setFilterRating] = useState(0);
  const [helpfulBusyId, setHelpfulBusyId] = useState(null);

  // HOW USED: fills `reviews` + `summary` state; sets `error` on failure.
  const loadReviews = useCallback(async () => {
    try {
      // QUERY: main — list reviews and the average/total for one product.
      const res = await reviewService.getProductReviews(productId);
      setReviews(res.data.reviews || []);
      setSummary({
        averageRating: res.data.averageRating || 0,
        total: res.data.total || 0,
      });
      setError(null);
    } catch (err) {
      setError(errMsg(err, 'Failed to load reviews'));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    setLoading(true);
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (!isAuthenticated) {
      setCanReview(null);
      setEligibilityError(null);
      return undefined;
    }

    let cancelled = false;
    // QUERY: main — can the current user review this product (delivered purchase)?
    reviewService
      .canReview(productId)
      .then((res) => {
        if (!cancelled) {
          setCanReview(res.data);
          setEligibilityError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCanReview(null);
          setEligibilityError(errMsg(err, 'Could not verify review eligibility'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId, isAuthenticated, reviews.length]);

  // HOW USED: Helpful vote — redirects guests to /auth, else votes and reloads.
  const handleHelpful = async (id) => {
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: location } });
      return;
    }

    setHelpfulBusyId(id);
    try {
      // QUERY: main — record a "helpful" vote on one review.
      await reviewService.markHelpful(id);
      await loadReviews();
    } catch (err) {
      toast.error(errMsg(err, 'Could not mark this review helpful'));
    } finally {
      setHelpfulBusyId(null);
    }
  };

  const ratingCounts = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: reviews.filter((review) => review.rating === rating).length,
  }));
  const visibleReviews = filterRating
    ? reviews.filter((review) => review.rating === filterRating)
    : reviews;

  return (
    <section
      className="mt-8 overflow-hidden rounded-3xl border border-ink/8 bg-white shadow-sm"
      aria-labelledby="customer-reviews-heading"
    >
      <div className="border-b border-ink/8 bg-gradient-to-br from-parchment/70 to-white p-5 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-dark">
              Voices from the community
            </p>
            <h2 id="customer-reviews-heading" className="mt-2 text-3xl sm:text-4xl">
              Customer reviews
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-ink-faint">
              Honest feedback from our community. You can review this product without a purchase;
              delivered orders are marked as verified.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-soft shadow-sm">
              <span className="text-moss" aria-hidden="true">✓</span>
              Verified purchase badge shown when applicable
            </p>
          </div>

          <div className="grid gap-6 rounded-2xl border border-ink/8 bg-white p-5 shadow-sm sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
            <div className="min-w-32 text-center sm:border-r sm:border-ink/10 sm:pr-6">
              <p className="font-display text-5xl leading-none text-ink">
                {summary.total > 0 ? summary.averageRating.toFixed(1) : '—'}
              </p>
              <div className="mt-2 flex justify-center">
                <StarRating value={summary.averageRating} size="text-lg" />
              </div>
              <p className="mt-2 text-xs text-ink-faint">
                {summary.total} {summary.total === 1 ? 'review' : 'reviews'}
              </p>
            </div>

            <div className="space-y-2" role="group" aria-label="Filter reviews by rating">
              {ratingCounts.map(({ rating, count }) => {
                const active = filterRating === rating;
                const percentage = summary.total ? (count / summary.total) * 100 : 0;

                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => setFilterRating(active ? 0 : rating)}
                    disabled={count === 0 && !active}
                    aria-label={`${rating} star${rating === 1 ? '' : 's'}: ${count} reviews`}
                    aria-pressed={active}
                    className="group flex w-full items-center gap-3 rounded-lg px-2 py-1 text-left text-xs transition hover:bg-cream disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    <span className="w-10 shrink-0 text-ink-soft">{rating} star</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                      <span
                        className="block h-full rounded-full bg-saffron transition-[width]"
                        style={{ width: `${percentage}%` }}
                      />
                    </span>
                    <span className="w-5 shrink-0 text-right text-ink-faint">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6 p-5 sm:p-8">
        {canReview?.allowed && (
          <ReviewForm
            productId={productId}
            onSubmitted={() => {
              loadReviews();
              setCanReview({
                allowed: false,
                alreadyReviewed: true,
                reason: 'You have already reviewed this product',
              });
            }}
          />
        )}

        {isAuthenticated && canReview && !canReview.allowed && canReview.reason && (
          <p className="rounded-2xl border border-ink/8 bg-cream/70 px-4 py-3 text-sm text-ink-soft">
            {canReview.reason}
          </p>
        )}

        {isAuthenticated && eligibilityError && (
          <p role="alert" className="rounded-2xl border border-clay-red/20 bg-clay-red-soft/40 px-4 py-3 text-sm text-clay-red">
            {eligibilityError} Refresh the page to try again.
          </p>
        )}

        {!isAuthenticated && (
          <div className="flex flex-col gap-3 rounded-2xl border border-terracotta/15 bg-terracotta-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <p className="font-semibold text-ink">Have thoughts about this piece?</p>
              <p className="mt-1 text-sm text-ink-soft">
                Sign in to share your review. A purchase is not required.
              </p>
            </div>
            <Link
              to="/auth"
              state={{ from: location }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-terracotta-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
            >
              Sign in to review <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl">
              {filterRating ? `${filterRating}-star reviews` : 'Shopper experiences'}
            </h3>
            {filterRating > 0 && (
              <button
                type="button"
                onClick={() => setFilterRating(0)}
                className="text-sm font-semibold text-terracotta-dark underline underline-offset-2 hover:text-ink"
              >
                Show all reviews
              </button>
            )}
          </div>

          {loading && (
            <div className="space-y-3" aria-label="Loading customer reviews">
              {[1, 2].map((item) => (
                <div key={item} className="animate-pulse rounded-2xl border border-ink/8 p-5">
                  <div className="h-4 w-32 rounded bg-linen" />
                  <div className="mt-4 h-3 w-full rounded bg-linen" />
                  <div className="mt-2 h-3 w-2/3 rounded bg-linen" />
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-clay-red/20 bg-clay-red-soft/40 p-5">
              <p role="alert" className="text-sm text-clay-red">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  loadReviews();
                }}
                className="mt-3 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && reviews.length === 0 && (
            <div className="rounded-2xl border border-dashed border-ink/15 bg-cream/50 px-5 py-9 text-center">
              <span className="text-3xl text-saffron-dark" aria-hidden="true">✦</span>
              <p className="mt-2 font-semibold text-ink">The first story is yours to tell</p>
              <p className="mt-1 text-sm text-ink-faint">
                Sign in to share your experience. Delivered purchases receive a verified badge.
              </p>
            </div>
          )}

          {!loading && !error && reviews.length > 0 && visibleReviews.length === 0 && (
            <p className="rounded-2xl bg-cream/60 px-5 py-8 text-center text-sm text-ink-faint">
              There are no {filterRating}-star reviews yet.
            </p>
          )}

          {!loading && !error && visibleReviews.length > 0 && (
            <div className="space-y-4">
              {visibleReviews.map((review) => (
                <ReviewCard
                  key={review._id}
                  review={review}
                  onHelpful={handleHelpful}
                  helpfulBusy={helpfulBusyId === review._id}
                  canVote={review.user?._id !== undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default ReviewsSection;
