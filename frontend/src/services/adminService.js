import { apiClient } from './apiClient';

export const adminService = {
  getStats() {
    return apiClient.get('/admin/stats');
  },
  listListings(params = {}) {
    return apiClient.get('/admin/listings', { params });
  },
  moderateListing(id, payload) {
    return apiClient.patch(`/admin/listings/${id}/moderation`, payload);
  },
  getModerationRecords() {
    return apiClient.get('/admin/moderation-records');
  },
  listTaxonomies(kind = '') {
    return apiClient.get('/admin/taxonomies', { params: kind ? { kind } : {} });
  },
  createTaxonomy(payload) {
    return apiClient.post('/admin/taxonomies', payload);
  },
  updateTaxonomy(id, payload) {
    return apiClient.patch(`/admin/taxonomies/${id}`, payload);
  },
  archiveTaxonomy(id) {
    return apiClient.delete(`/admin/taxonomies/${id}`);
  },
};
