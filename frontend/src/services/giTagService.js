import api from './api';

// WHERE USED: GISearch page (list + detail drawer).
// HOW USED: axios wrappers for public GI tag catalogue.
export const giTagService = {
  // QUERY: main — GI tag list with filters for /gi-search page.
  getAll: (params) => api.get('/gi-tags', { params }),

  // QUERY: main — single GI tag detail (linked artisans/products).
  getById: (id) => api.get(`/gi-tags/${id}`),
};

export default giTagService;
