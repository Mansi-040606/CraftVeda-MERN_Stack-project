import api from './api';

// WHERE USED: VerifyCertificate, OrderDetail (generate/list).
// HOW USED: axios wrappers for public verify/fetch and buyer generate/list.
export const certificateService = {
  // QUERY: main — valid/invalid verdict for a certificate number.
  verify: (certificateNumber) => api.get(`/certificates/verify/${encodeURIComponent(certificateNumber)}`),

  // QUERY: main — full certificate with product + artisan details.
  get: (certificateNumber) => api.get(`/certificates/${encodeURIComponent(certificateNumber)}`),

  // QUERY: main — generate certificate for a delivered order item.
  generate: (orderId, productId) => api.post('/certificates/generate', { orderId, productId }),

  // QUERY: main — certificates attached to one order (OrderDetail).
  getByOrder: (orderId) => api.get(`/certificates/order/${encodeURIComponent(orderId)}`),

  // QUERY: main — all certificates owned by the logged-in buyer.
  getMine: () => api.get('/certificates/mine'),
};

export default certificateService;
