import { apiClient } from './apiClient';

export const listingService = {
  parseNaturalSearch(query) {
    return apiClient.post('/ai/search', { query });
  },
  generateDescription(details) {
    return apiClient.post('/ai/description', { details });
  },
  explainMatch(criteria, listingId) {
    return apiClient.post('/ai/explain', { criteria, listingId });
  },
  semanticSearch(query, filters = {}) {
    return apiClient.post('/ai/semantic-search', { query, filters });
  },
  estimatePrice(property) {
    return apiClient.post('/ai/price-estimate/draft', { property });
  },
  estimateListingPrice(listingId) {
    return apiClient.post('/ai/price-estimate', { listingId });
  },
  browse(params = {}) {
    return apiClient.get('/listings', { params });
  },
  getFeatured(limit = 6) {
    return apiClient.get('/listings/featured', { params: { limit } });
  },
  getRecent(limit = 6) {
    return apiClient.get('/listings/recent', { params: { limit } });
  },
  getPopularLocations() {
    return apiClient.get('/listings/locations');
  },
  getCategories() {
    return apiClient.get('/listings/categories');
  },
  getTaxonomies(kind) {
    return apiClient.get('/listings/taxonomies', { params: kind ? { kind } : {} });
  },
  getSimilar(id, limit = 3) {
    return apiClient.get(`/listings/${id}/similar`, { params: { limit } });
  },
  getById(id) {
    return apiClient.get(`/listings/${id}`);
  },
  getMyListings(params = {}) {
    return apiClient.get('/listings/my', { params });
  },
  uploadImages(files, onProgress) {
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append('images', file);
    });
    return apiClient.post('/listings/upload-images', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000,
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      },
    });
  },
  removePendingImage(assetId) {
    return apiClient.delete(`/listings/upload-images/${assetId}`);
  },
  create(payload) {
    return apiClient.post('/listings', payload);
  },
  update(id, payload) {
    return apiClient.patch(`/listings/${id}`, payload);
  },
  remove(id) {
    return apiClient.delete(`/listings/${id}`);
  },
};
