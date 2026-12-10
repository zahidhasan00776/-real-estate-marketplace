import { apiClient } from './apiClient';

export const favouriteService = {
  list() {
    return apiClient.get('/favourites');
  },
  add(listingId, notes = '') {
    return apiClient.post('/favourites', { listingId, notes });
  },
  remove(listingId) {
    return apiClient.delete(`/favourites/${listingId}`);
  },
};
