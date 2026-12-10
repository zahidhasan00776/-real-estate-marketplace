import { apiClient, setAccessToken } from './apiClient';

export const authService = {
  async register(payload) {
    const response = await apiClient.post('/auth/register', payload);
    if (response?.data?.token) {
      setAccessToken(response.data.token);
    }
    return response;
  },

  async login(payload) {
    const response = await apiClient.post('/auth/login', payload);
    if (response?.data?.token) {
      setAccessToken(response.data.token);
    }
    return response;
  },

  async logout() {
    try {
      return await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  getMe() {
    return apiClient.get('/auth/me');
  },
};
