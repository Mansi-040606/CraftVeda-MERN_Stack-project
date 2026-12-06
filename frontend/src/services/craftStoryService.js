import api from './api';

// WHERE USED: Stories list, Stories/Detail, Home (featured stories).
// HOW USED: axios wrappers for public craft-story catalogue.
export const craftStoryService = {
  // QUERY: main — story list with filters for /stories and Home.
  getAll: (params) => api.get('/craft-stories', { params }),

  // QUERY: main — single story by slug for /stories/:slug detail.
  getBySlug: (slug) => api.get(`/craft-stories/${slug}`),
};

export default craftStoryService;
