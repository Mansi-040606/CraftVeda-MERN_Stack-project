import api from './api';

// WHERE USED: CartContext.jsx (cart drawer / checkout cart lines).
// HOW USED: axios wrappers for /api/cart get/add/update/remove/clear.
export const cartService = {
  // QUERY: main — full cart for the current user.
  get: () => api.get('/cart'),

  // QUERY: main — add a product to the cart.
  add: (productId, quantity) => api.post('/cart', { productId, quantity }),

  // QUERY: main — update quantity of one cart line.
  updateQuantity: (productId, quantity) => api.put(`/cart/${productId}`, { quantity }),

  // QUERY: main — remove one product from the cart.
  remove: (productId) => api.delete(`/cart/${productId}`),

  // QUERY: main — empty the entire cart.
  clear: () => api.delete('/cart'),
};

export default cartService;
