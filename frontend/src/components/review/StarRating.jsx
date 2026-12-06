import { useState } from 'react';

// WHERE USED: ReviewsSection, ReviewForm, ReviewCard, ProductDetail,
// Artisans list, Home, ArtisanProfile.
// HOW USED: 0–5 star display for `value`; pass `onChange` to make it a
// clickable picker (hover previews the choice), `size` sets the text-size class.
function StarRating({ value = 0, onChange, size = 'text-lg' }) {
  // HOW USED: hover preview while interactive; ignored in read-only mode.
  const [hovered, setHovered] = useState(0);
  const numericValue = Math.min(5, Math.max(0, Number(value) || 0));
  const interactive = typeof onChange === 'function';
  const shown = interactive && hovered > 0 ? hovered : numericValue;

  if (!interactive) {
    return (
      <span
        className={`relative inline-flex leading-none ${size}`}
        role="img"
        aria-label={`Rating: ${numericValue.toFixed(1)} out of 5`}
      >
        <span className="text-ink/15" aria-hidden="true">★★★★★</span>
        <span
          className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap text-saffron-dark"
          style={{ width: `${(numericValue / 5) * 100}%` }}
          aria-hidden="true"
        >
          ★★★★★
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center leading-none ${size}`}
      role="group"
      aria-label="Your rating"
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHovered(star)}
          aria-label={`${star} star${star === 1 ? '' : 's'}`}
          aria-pressed={numericValue === star}
          className={`rounded-sm px-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta ${
            star <= shown ? 'text-saffron-dark' : 'text-ink/20'
          }`}
        >
          ★
        </button>
      ))}
    </span>
  );
}

export default StarRating;
