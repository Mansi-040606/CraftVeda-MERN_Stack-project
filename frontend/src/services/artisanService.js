import api, { multipart } from './api';

const uploadField = (url, field, file) => {
  const fd = new FormData();
  fd.append(field, file);
  return api.post(url, fd, multipart);
};

// WHERE USED: Home, Artisans, ArtisanProfile, ArtisanProfileEdit,
// ArtisanDashboard, ArtisanOrders, GISearch pages.
// HOW USED: axios wrappers for /artisans — public catalogue lookups plus the
// logged-in artisan's own profile/dashboard endpoints; consumers await the
// axios response and read `response.data`.
export const artisanService = {
  // QUERY: main — public artisan list (Home featured, Artisans page).
  getAll: (params) => api.get('/artisans', { params }),
  // QUERY: main — single artisan profile (ArtisanProfile, GISearch).
  getById: (id) => api.get(`/artisans/${id}`),
  // QUERY: main — one artisan's products (ArtisanProfile, GISearch).
  getProducts: (id) => api.get(`/artisans/${id}/products`),
  // QUERY: main — create an artisan profile (currently unused).
  create: (data) => api.post('/artisans', data),
  // QUERY: main — save profile edits from ArtisanProfileEdit.
  update: (id, data) => api.put(`/artisans/${id}`, data),

  // Logged-in artisan: own profile + dashboard data.
  // QUERY: main — the logged-in artisan's own profile (ArtisanProfileEdit).
  getMy: () => api.get('/artisans/me'),
  // QUERY: main — dashboard KPI stats (ArtisanDashboard).
  myStats: () => api.get('/artisans/me/stats'),
  // QUERY: main — order history for the artisan (ArtisanOrders).
  myOrders: (params) => api.get('/artisans/me/orders', { params }),

  // --- images (Cloudinary) ---
  // QUERY: main — multipart profile image upload (ArtisanProfileEdit).
  uploadProfileImage: (file) => uploadField('/artisans/me/profile-image', 'image', file),
  // QUERY: main — multipart cover image upload (ArtisanProfileEdit).
  uploadCoverImage: (file) => uploadField('/artisans/me/cover-image', 'image', file),
};

export default artisanService;
