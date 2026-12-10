import { apiClient } from './apiClient';

export const savedSearchService = {
  list() {
    return apiClient.get('/saved-searches');
  },
  create(payload) {
    return apiClient.post('/saved-searches', payload);
  },
  remove(id) {
    return apiClient.delete(`/saved-searches/${id}`);
  },
};
