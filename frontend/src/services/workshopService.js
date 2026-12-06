import api from './api';

// WHERE USED: /workshops, /workshop/:id, /my-bookings, /artisan/workshops pages.
// HOW USED: axios wrappers for public catalogue, customer booking, and artisan CRUD.
export const workshopService = {
  // QUERY: main — public workshop list with filters for /workshops page.
  getAll: (params) => api.get('/workshops', { params }),

  // QUERY: main — single workshop detail for /workshop/:id page.
  getById: (id) => api.get(`/workshops/${id}`),

  // QUERY: main — book seats on a workshop from /workshop/:id.
  book: (id, data) => api.post(`/workshops/${id}/book`, data),

  // QUERY: main — logged-in customer's bookings for /my-bookings.
  getMyBookings: () => api.get('/workshops/my-bookings'),

  // QUERY: main — cancel one booking from /my-bookings.
  cancelBooking: (bookingId) => api.delete(`/workshops/bookings/${bookingId}`),

  // QUERY: main — artisan's own workshops for /artisan/workshops list.
  getMine: () => api.get('/workshops/mine'),

  // QUERY: main — create a workshop from the artisan workshop form.
  create: (data) => api.post('/workshops/mine', data),

  // QUERY: main — update an artisan-owned workshop.
  update: (id, data) => api.put(`/workshops/mine/${id}`, data),

  // QUERY: main — delete an artisan-owned workshop.
  remove: (id) => api.delete(`/workshops/mine/${id}`),

  // QUERY: main — bookings for one artisan workshop (manage attendees).
  getMineBookings: (id) => api.get(`/workshops/mine/${id}/bookings`),

  // QUERY: main — patch one booking (status/notes) from artisan side.
  updateMineBooking: (id, bookingId, data) =>
    api.patch(`/workshops/mine/${id}/bookings/${bookingId}`, data),
};

export default workshopService;
