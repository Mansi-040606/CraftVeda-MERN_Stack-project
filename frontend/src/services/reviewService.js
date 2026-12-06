import api from './api';

// WHERE USED: ReviewsSection.jsx, ReviewForm.jsx, ArtisanProfile page.
// HOW USED: axios wrappers for product/artisan reviews, eligibility, create, helpful.
export const reviewService = {
  // QUERY: main — reviews on one product (product detail ReviewsSection).
  getProductReviews: (productId) => api.get(`/reviews/product/${productId}`),

  // QUERY: main — reviews for one artisan (ArtisanProfile page).
  getArtisanReviews: (artisanId) => api.get(`/reviews/artisan/${artisanId}`),

  // QUERY: main — whether the current user may review this product.
  canReview: (productId) => api.get(`/reviews/product/${productId}/can-review`),

  // QUERY: main — submit a new review from ReviewForm.
  create: (data) => api.post('/reviews', data),

  // QUERY: main — mark a review as helpful (thumb-up counter).
  markHelpful: (id) => api.put(`/reviews/${id}/helpful`),
};

export default reviewService;
