import api, { multipart } from './api';

// WHERE USED: Products, Home, ArtisanProducts, ArtisanProductEdit, ImageManager.
// HOW USED: axios wrappers for public catalogue plus artisan product CRUD/images.
export const productService = {
  // QUERY: main — public product list with filters (Products / Home).
  getAll: (params) => api.get('/products', { params }),

  // QUERY: main — single product detail for product page.
  getById: (id) => api.get(`/products/${id}`),

  // QUERY: main — create a product (ArtisanProducts form).
  create: (data) => api.post('/products', data),

  // QUERY: main — full update of an artisan product (ArtisanProductEdit).
  update: (id, data) => api.put(`/products/${id}`, data),

  // QUERY: main — delete an artisan product.
  delete: (id) => api.delete(`/products/${id}`),

  // QUERY: main — artisan's own products incl. inactive (ArtisanProducts list).
  getMine: (params) => api.get('/products/mine', { params }),

  // QUERY: main — one artisan product for edit form (ownership checked server-side).
  getMineById: (id) => api.get(`/products/mine/${id}`),

  // QUERY: main — clone into a hidden draft copy (no images).
  duplicate: (id) => api.post(`/products/${id}/duplicate`),

  // QUERY: main — partial update: quick stock edit and activate/deactivate.
  patch: (id, data) => api.patch(`/products/${id}`, data),

  // QUERY: main — multipart upload of up to 6 images to an existing product.
  uploadImages: (id, files) => {
    const fd = new FormData();
    files.forEach((file) => fd.append('images', file));
    return api.post(`/products/${id}/images`, fd, multipart);
  },

  // QUERY: main — remove one image URL from the product (best-effort cleanup).
  deleteImage: (id, url) => api.delete(`/products/${id}/images`, { data: { url } }),

  // QUERY: main — reorder images; the first URL becomes the cover image.
  reorderImages: (id, images) => api.put(`/products/${id}/images/order`, { images }),
};

export default productService;
