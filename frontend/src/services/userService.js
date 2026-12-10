import { apiClient, setAccessToken } from './apiClient';

export const userService = {
  getMyProfile() {
    return apiClient.get('/users/me');
  },

  updateMyProfile(payload) {
    return apiClient.patch('/users/me', payload);
  },

  async changeMyPassword(payload) {
    const response = await apiClient.patch('/users/me/password', payload);
    if (response?.data?.token) {
      setAccessToken(response.data.token);
    }
    return response;
  },

  listUsers(params = {}) {
    return apiClient.get('/users', { params });
  },

  getUser(id) {
    return apiClient.get(`/users/${id}`);
  },

  updateUserStatus(id, isActive) {
    return apiClient.patch(`/users/${id}/status`, { isActive });
  },

  updateUserRole(id, role) {
    return apiClient.patch(`/users/${id}/role`, { role });
  },
};
