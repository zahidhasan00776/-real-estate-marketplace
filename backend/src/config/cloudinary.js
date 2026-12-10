import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

let credentialCheck = { authenticated: null, errorCode: null };

const hasCloudinaryCredentials = () => {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return (
    Boolean(cloudName && apiKey && apiSecret) &&
    !cloudName.startsWith('your_') &&
    !apiKey.startsWith('your_') &&
    !apiSecret.startsWith('your_')
  );
};

export const configureCloudinary = () => {
  if (!hasCloudinaryCredentials()) {
    credentialCheck = { authenticated: false, errorCode: 'CLOUDINARY_NOT_CONFIGURED' };
    return { configured: false };
  }

  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });

  credentialCheck = { authenticated: null, errorCode: null };
  return { configured: true };
};

export const verifyCloudinaryCredentials = async (timeoutMs = 4000) => {
  if (!configureCloudinary().configured) return getCloudinaryStatus();

  let timeout;
  try {
    const result = await Promise.race([
      cloudinary.api.ping(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Object.assign(new Error('Cloudinary check timed out'), { code: 'CLOUDINARY_TIMEOUT' })), timeoutMs);
      }),
    ]);
    credentialCheck = result?.status === 'ok'
      ? { authenticated: true, errorCode: null }
      : { authenticated: false, errorCode: 'CLOUDINARY_PING_FAILED' };
  } catch (error) {
    const httpCode = error?.http_code || error?.error?.http_code;
    credentialCheck = {
      authenticated: false,
      errorCode: httpCode === 401 ? 'CLOUDINARY_AUTH_REJECTED' : error.code || 'CLOUDINARY_PING_FAILED',
    };
  } finally {
    clearTimeout(timeout);
  }

  return getCloudinaryStatus();
};

export const getCloudinaryStatus = () => ({
  configured: hasCloudinaryCredentials(),
  cloudName: hasCloudinaryCredentials() ? env.cloudinary.cloudName : null,
  authenticated: credentialCheck.authenticated,
  errorCode: credentialCheck.errorCode,
});

export { cloudinary };
