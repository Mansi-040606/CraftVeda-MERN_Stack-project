import api from './api';

// WHERE USED: Donate page, CustomerDashboard (my donations).
// HOW USED: axios wrappers for donation list, own history, and create/pledge.
export const donationService = {
  // QUERY: main — public/featured donation list on /donate.
  getAll: (params) => api.get('/donations', { params }),

  // QUERY: main — current user's donation history (CustomerDashboard).
  getMine: () => api.get('/donations/mine'),

  // QUERY: main — record a donation/pledge from /donate form.
  create: (data) => api.post('/donations', data),
};

export default donationService;
