import { apiClient } from './apiClient';

export const inquiryService = {
  create(payload) {
    return apiClient.post('/inquiries', payload);
  },
  listSent() {
    return apiClient.get('/inquiries/sent');
  },
  listReceived() {
    return apiClient.get('/inquiries/received');
  },
  reply(id, message) {
    return apiClient.post(`/inquiries/${id}/reply`, { message });
  },
  updateStatus(id, status) {
    return apiClient.patch(`/inquiries/${id}/status`, { status });
  },
};
