import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const normalizeError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new ApiError(400, 'Validation failed', 'VALIDATION_ERROR', details);
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return new ApiError(400, `Invalid value for '${err.path}'`, 'INVALID_IDENTIFIER');
  }

  // MongoDB duplicate key
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    return new ApiError(
      409,
      `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      'DUPLICATE_RESOURCE'
    );
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return new ApiError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }

  if (err.name === 'TokenExpiredError') {
    return new ApiError(401, 'Authentication token expired', 'TOKEN_EXPIRED');
  }

  // Upstream Axios failure (e.g., AI Service unreachable)
  if (err.isAxiosError) {
    const status = err.response?.status || 502;
    const upstreamMessage = status >= 500 ? 'A connected service is temporarily unavailable' : 'Connected service rejected the request';
    return new ApiError(status, upstreamMessage, 'UPSTREAM_SERVICE_ERROR');
  }

  if (Number.isInteger(err.statusCode) && err.statusCode < 500) {
    return new ApiError(err.statusCode, err.message || 'Request failed', err.code || 'REQUEST_ERROR');
  }
  return new ApiError(500, 'Internal server error', 'INTERNAL_ERROR');
};

export const errorHandler = (err, req, res, _next) => {
  const normalized = normalizeError(err);

  if (env.nodeEnv !== 'test' && normalized.statusCode >= 500) {
    console.error('[Error]', {
      name: err.name,
      code: normalized.code,
      statusCode: normalized.statusCode,
      method: req.method,
      path: req.path,
    });
  }

  const payload = {
    success: false,
    message: normalized.message,
    data: null,
    error: {
      code: normalized.code,
      details: normalized.details,
    },
    timestamp: new Date().toISOString(),
  };

  return res.status(normalized.statusCode).json(payload);
};
