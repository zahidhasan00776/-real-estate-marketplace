import { apiClient } from './apiClient';

export const systemService = {
  getBackendHealth: () => apiClient.get('/health'),
  getSystemHealth: () => apiClient.get('/health/system'),
};
