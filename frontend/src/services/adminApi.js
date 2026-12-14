import api from './api';

// WHERE USED: Admin pages — index.jsx, DashboardCharts, Applications, Donations,
// GITags, Orders, Products, Reviews, Stories, Users, Workshops.
// HOW USED: default-exported object of axios wrappers for /admin/* and other
// admin-only endpoints; consumers call `adminApi.<method>(...)` and await the
// axios response.
const adminApi = {
  // QUERY: main — platform totals for the admin dashboard cards.
  stats: () => api.get('/admin/stats'),
  // QUERY: main — revenue/order time series for the dashboard charts (last N months).
  statsTimeSeries: (months) => api.get('/admin/stats/timeseries', { params: { months } }),

  // QUERY: main — paginated user list for Admin/Users.
  users: (params) => api.get('/admin/users', { params }),
  // QUERY: main — edit a user's role or status from Admin/Users.
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  // QUERY: main — delete a user from Admin/Users.
  deleteUser: (id) => api.delete(`/admin/users/${id}`),

  // QUERY: main — paginated order list for Admin/Orders.
  orders: (params) => api.get('/admin/orders', { params }),
  // QUERY: main — change order status (and optionally tracking) from Admin/Orders.
  updateOrderStatus: (id, payload) =>
    api.put(`/admin/orders/${id}/status`, typeof payload === 'string' ? { orderStatus: payload } : payload),

  // QUERY: main — admin product list for Admin/Products.
  products: (params) => api.get('/products/admin', { params }),
  // QUERY: main — create a product from the Admin/Products form.
  createProduct: (data) => api.post('/products', data),
  // QUERY: main — full edit of a product from Admin/Products.
  updateProduct: (id, data) => api.put(`/products/${id}`, data),
  // QUERY: main — partial product edits (toggle active, set stock) in Admin/Products.
  patchProduct: (id, data) => api.patch(`/products/${id}`, data),
  // QUERY: main — delete a product from Admin/Products.
  deleteProduct: (id) => api.delete(`/products/${id}`),

  // QUERY: main — paginated artisan application queue for Admin/Applications.
  applications: (params) => api.get('/artisan-applications', { params }),
  // QUERY: main — approve an application from Admin/Applications.
  approveApplication: (id, adminNotes) => api.put(`/artisan-applications/${id}/approve`, { adminNotes }),
  // QUERY: main — reject an application from Admin/Applications.
  rejectApplication: (id, adminNotes) => api.put(`/artisan-applications/${id}/reject`, { adminNotes }),

  // QUERY: main — admin workshop list for Admin/Workshops.
  workshops: (params) => api.get('/workshops/admin', { params }),
  // QUERY: main — toggle/patch a workshop (e.g. isActive) in Admin/Workshops.
  patchWorkshop: (id, data) => api.patch(`/workshops/${id}`, data),

  // QUERY: main — all donations for Admin/Donations.
  donations: (params) => api.get('/donations/all', { params }),
  // QUERY: main — update a donation's payment status in Admin/Donations.
  updateDonationStatus: (id, paymentStatus) => api.patch(`/donations/${id}`, { paymentStatus }),

  // QUERY: main — admin GI tag list for Admin/GITags.
  giTags: (params) => api.get('/gi-tags/admin', { params }),
  // QUERY: main — admin GI tag detail for the detail and edit pages.
  getGITag: (id) => api.get(`/gi-tags/admin/${id}`),
  // QUERY: main — create a GI tag from Admin/GITags.
  createGITag: (data) => api.post('/gi-tags', data),
  // QUERY: main — full edit of a GI tag in Admin/GITags.
  updateGITag: (id, data) => api.put(`/gi-tags/${id}`, data),
  // QUERY: main — partial GI tag edit (e.g. isActive) in Admin/GITags.
  patchGITag: (id, data) => api.patch(`/gi-tags/${id}`, data),
  // QUERY: main — delete an unreferenced GI tag from Admin/GITags.
  deleteGITag: (id) => api.delete(`/gi-tags/${id}`),

  // QUERY: main — craft story list for Admin/Stories.
  stories: (params) => api.get('/craft-stories', { params }),
  // QUERY: main — create a craft story from Admin/Stories.
  createStory: (data) => api.post('/craft-stories', data),
  // QUERY: main — edit a craft story in Admin/Stories.
  updateStory: (id, data) => api.put(`/craft-stories/${id}`, data),
  // QUERY: main — delete a craft story from Admin/Stories.
  deleteStory: (id) => api.delete(`/craft-stories/${id}`),

  // QUERY: main — review moderation list for Admin/Reviews.
  reviews: (params) => api.get('/reviews', { params }),
  // QUERY: main — approve/unapprove a review in Admin/Reviews.
  patchReview: (id, data) => api.patch(`/reviews/${id}`, data),

  // QUERY: main — all artisan profiles for the owner dropdown in Admin/Products.
  artisans: () => api.get('/admin/artisans'),
  // QUERY: main — verify/unverify an artisan profile from Admin/Applications.
  setArtisanVerified: (artisanId, isVerified) =>
    api.patch(`/admin/artisans/${artisanId}/verify`, { isVerified }),
};

export default adminApi;
