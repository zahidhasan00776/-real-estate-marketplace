export const env = {
  apiBaseUrl: (
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
  ).replace(/\/+$/, ''),
  appName: import.meta.env.VITE_APP_NAME || 'Real Estate Marketplace',
};
