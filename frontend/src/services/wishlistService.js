import api from './api';

// WHERE USED: CartContext.jsx (shared by cart/wishlist UI across pages).
// HOW USED: axios wrappers for /api/wishlist get/add/remove/move-to-cart.
export const wishlistService = {
  // QUERY: main — full wishlist for the current user.
  get: () => api.get('/wishlist'),

  // QUERY: main — add a product to the wishlist.
  add: (productId) => api.post(`/wishlist/${productId}`),

  // QUERY: main — remove a product from the wishlist.
  remove: (productId) => api.delete(`/wishlist/${productId}`),

  // QUERY: main — move wishlist item into the cart (then drop from wishlist).
  moveToCart: (productId, quantity = 1) => api.post(`/wishlist/${productId}/move-to-cart`, { quantity }),
};

export default wishlistService;
