import api from './api';

export const productCategoryService = {
  getAll: () => api.get('/product-categories'),
  create: (data) => api.post('/product-categories', data),
  update: (id, data) => api.put(`/product-categories/${id}`, data),
  delete: (id) => api.delete(`/product-categories/${id}`)
};

export default productCategoryService;
