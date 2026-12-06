import StarRating from './StarRating';

// WHERE USED: ReviewsSection list and ArtisanProfile's review list.
// HOW USED: one review article from a `review` object — avatar/initials,
// stars, date, verified badge, title, comment, images, and an optional
// Helpful vote button (`onHelpful` + `canVote` gate it).

const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// One review entry: avatar, stars, title, comment, verified badge, helpful vote.
function ReviewCard({ review, onHelpful, canVote, helpfulBusy = false }) {
  const name = review.user?.name || 'Anonymous';
  const initial = name.charAt(0).toUpperCase();
  const avatar = review.user?.avatar;

  return (
    <article className="rounded-2xl border border-ink/8 bg-white p-5 transition hover:border-terracotta/20 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {avatar ? (
            <img
              src={avatar}
              alt=""
              loading="lazy"
              className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-parchment"
            />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta-soft font-semibold text-terracotta-dark ring-2 ring-parchment">
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{name}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-faint">
              <time dateTime={review.createdAt}>{shortDate(review.createdAt)}</time>
              {review.isVerifiedPurchase && (
                <span className="inline-flex items-center gap-1 font-medium text-moss">
                  <span aria-hidden="true">✓</span> Verified purchase
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:shrink-0">
          <StarRating value={review.rating} size="text-base" />
          <span className="text-sm font-semibold text-ink">{Number(review.rating).toFixed(1)}</span>
        </div>
      </div>

      {review.title && <h4 className="mt-4 text-lg font-semibold text-ink">{review.title}</h4>}
      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-ink-soft">{review.comment}</p>

      {review.images?.length > 0 && (
        <div className="mt-4 flex gap-2">
          {review.images.map((src, idx) => (
            <img
              key={idx}
              src={src}
              alt=""
              loading="lazy"
              className="h-20 w-20 rounded-xl border border-ink/10 object-cover"
            />
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 pt-4 text-sm">
        <span className="text-xs text-ink-faint">
          {typeof review.helpful === 'number' && review.helpful > 0
            ? `${review.helpful} found this helpful`
            : 'Was this review helpful?'}
        </span>
        {onHelpful && canVote && (
          <button
            type="button"
            onClick={() => onHelpful(review._id)}
            disabled={helpfulBusy}
            className="rounded-full border border-ink/10 px-4 py-2 text-xs font-semibold text-ink-soft transition hover:border-terracotta/40 hover:bg-terracotta-soft hover:text-terracotta-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta disabled:cursor-wait disabled:opacity-60"
          >
            {helpfulBusy ? 'Saving…' : 'Helpful'}
            {review.helpful > 0 && ` · ${review.helpful}`}
          </button>
        )}
      </div>
    </article>
  );
}

export default ReviewCard;
