import mongoose from 'mongoose';
import { User, RevokedToken } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { extractTokenFromRequest, verifyAccessToken } from '../utils/jwt.js';

export const requireDatabaseConnected = (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(
      new ApiError(
        503,
        'Database connection is not active. Please configure MongoDB Atlas in backend/.env.',
        'DATABASE_UNAVAILABLE'
      )
    );
  }
  return next();
};

const resolveAuthenticatedUser = async (token) => {
  const decoded = verifyAccessToken(token);

  if (!decoded?.sub || !decoded?.jti) {
    throw new ApiError(401, 'Malformed authentication token', 'INVALID_TOKEN');
  }

  const revoked = await RevokedToken.exists({ jti: decoded.jti });
  if (revoked) {
    throw new ApiError(401, 'Session has been logged out. Please sign in again.', 'TOKEN_REVOKED');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'Account associated with this token no longer exists', 'USER_NOT_FOUND');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.', 'ACCOUNT_INACTIVE');
  }

  if (decoded.iat && user.changedPasswordAfter(decoded.iat)) {
    throw new ApiError(
      401,
      'Password was recently changed. Please log in again.',
      'PASSWORD_CHANGED'
    );
  }

  return {
    user,
    auth: {
      jti: decoded.jti,
      expiresAt: decoded.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 86400 * 1000),
    },
  };
};

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please provide a valid token.', 'UNAUTHORIZED');
  }

  const { user, auth } = await resolveAuthenticatedUser(token);
  req.user = user;
  req.auth = auth;
  next();
});

export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return next();
  }

  try {
    const { user, auth } = await resolveAuthenticatedUser(token);
    req.user = user;
    req.auth = auth;
  } catch {
    // Guest access remains allowed if optional token is absent/expired
  }
  return next();
});

export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(
        403,
        `Access denied. Required role: ${allowedRoles.join(' or ')}`,
        'FORBIDDEN'
      )
    );
  }

  return next();
};
