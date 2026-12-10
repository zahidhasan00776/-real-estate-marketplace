import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const getJwtSecret = () => {
  if (!env.jwt.secret || env.jwt.secret.startsWith('replace_with_')) {
    throw new ApiError(
      500,
      'JWT_SECRET is not configured in backend/.env',
      'JWT_NOT_CONFIGURED'
    );
  }
  return env.jwt.secret;
};

export const signAccessToken = (user) => {
  const secret = getJwtSecret();
  const jti = crypto.randomUUID();

  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      jti,
    },
    secret,
    {
      expiresIn: env.jwt.expiresIn,
      issuer: 'real-estate-marketplace-api',
    }
  );

  const decoded = jwt.decode(token);
  return {
    token,
    jti,
    expiresAt: decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 86400 * 1000),
  };
};

export const verifyAccessToken = (token) => {
  const secret = getJwtSecret();
  return jwt.verify(token, secret, {
    issuer: 'real-estate-marketplace-api',
  });
};

export const extractTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.access_token) {
    return req.cookies.access_token;
  }
  return null;
};
