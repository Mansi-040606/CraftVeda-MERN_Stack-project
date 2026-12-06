import { useState } from 'react';
import StarRating from './StarRating';
import { reviewService } from '../../services/reviewService';
import { errMsg, toast } from '../Toast';

// WHERE USED: ReviewsSection — rendered only when the server said
// reviewability.allowed === true.
// HOW USED: star picker + optional title + comment form for `productId`;
// validates (≥1 star, ≥5 chars), posts the review, resets itself and calls
// `onSubmitted()` so the parent reloads the list.

// "Write a review" form. Rendered by ProductDetail only when the server
// said reviewability.allowed === true.
function ReviewForm({ productId, onSubmitted }) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const commentTooShort = comment.trim().length > 0 && comment.trim().length < 5;
  const ratingLabels = ['', 'Needs improvement', 'Could be better', 'It’s okay', 'Really good', 'Loved it'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (rating < 1) return toast.error('Please choose a star rating');
    if (comment.trim().length < 5) return toast.error('Please write at least 5 characters');

    setSubmitting(true);
    try {
      // QUERY: main — create a review (rating/title/comment) for this product.
      await reviewService.create({
        product: productId,
        rating,
        title: title.trim() || undefined,
        comment: comment.trim(),
      });
      toast.success('Review posted — thank you!');
      setRating(0);
      setTitle('');
      setComment('');
      onSubmitted?.();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to post review'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-terracotta/15 bg-cream/70 p-5 sm:p-6"
      aria-busy={submitting}
    >
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
          Your experience matters
        </p>
        <h3 className="mt-1 text-2xl">Write a review</h3>
        <p className="mt-1 text-sm text-ink-faint">
          Share honest feedback to help other shoppers and the artisan.
        </p>
      </div>

      <div className="mb-5">
        <p className="text-sm font-semibold text-ink">Overall rating</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <StarRating value={rating} onChange={setRating} size="text-3xl" />
          <span className="text-sm text-ink-soft" aria-live="polite">
            {ratingLabels[rating] || 'Select a star rating'}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="review-title" className="mb-1.5 block text-sm font-medium text-ink-soft">
            Review title <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <input
            id="review-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            placeholder="Sum up your experience"
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink-faint focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
          />
        </div>

        <div>
          <label htmlFor="review-comment" className="mb-1.5 block text-sm font-medium text-ink-soft">
            Your review
          </label>
          <textarea
            id="review-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            minLength={5}
            maxLength={1000}
            rows={5}
            required
            aria-invalid={commentTooShort}
            aria-describedby="review-comment-help"
            placeholder="What did you enjoy? How is the quality and craftsmanship?"
            className={`w-full resize-y rounded-xl border bg-white px-4 py-3 text-sm leading-6 text-ink outline-none transition placeholder:text-ink-faint focus:ring-4 focus:ring-terracotta/10 ${
              commentTooShort
                ? 'border-clay-red focus:border-clay-red'
                : 'border-ink/10 focus:border-terracotta'
            }`}
          />
          <div className="mt-1 flex justify-between gap-3 text-xs text-ink-faint">
            <p id="review-comment-help" aria-live="polite">
              {commentTooShort ? 'Please write at least 5 characters.' : 'At least 5 characters'}
            </p>
            <span>{comment.length}/1000</span>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting || rating < 1 || comment.trim().length < 5}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-6 py-3 font-semibold text-white transition hover:bg-terracotta-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:bg-linen disabled:text-ink-faint sm:w-auto"
      >
        {submitting ? 'Posting your review…' : 'Submit review'}
        {!submitting && <span aria-hidden="true">→</span>}
      </button>
    </form>
  );
}

export default ReviewForm;
