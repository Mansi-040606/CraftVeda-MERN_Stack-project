import api from './api';

// WHERE USED: BecomeArtisan page (submit + status check), CustomerDashboard
// (current application status).
// HOW USED: axios wrappers for /artisan-applications; consumers await the
// axios response and read `response.data`.
export const artisanApplicationService = {
  // QUERY: main — file a new artisan application from BecomeArtisan.
  submitApplication: (data) => api.post('/artisan-applications', data),
  // QUERY: main — the logged-in applicant's own application (BecomeArtisan, CustomerDashboard).
  getMyApplication: () => api.get('/artisan-applications/my-application'),
  // QUERY: main — full application list (admin queue uses adminApi.applications instead).
  getAllApplications: () => api.get('/artisan-applications'),
  // QUERY: main — single application detail by id (currently unused).
  getApplicationById: (id) => api.get(`/artisan-applications/${id}`),
  // QUERY: main — approve an application (admin flow uses adminApi.approveApplication).
  approveApplication: (id, adminNotes) => api.put(`/artisan-applications/${id}/approve`, { adminNotes }),
  // QUERY: main — reject an application (admin flow uses adminApi.rejectApplication).
  rejectApplication: (id, adminNotes) => api.put(`/artisan-applications/${id}/reject`, { adminNotes }),
};

export default artisanApplicationService;
