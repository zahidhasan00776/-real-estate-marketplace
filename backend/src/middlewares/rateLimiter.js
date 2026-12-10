import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const buildLimiter = (windowMs, max, message) => rateLimit({
  windowMs, max, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({
    success: false, message, data: null,
    error: { code: 'RATE_LIMIT_EXCEEDED', details: null },
    timestamp: new Date().toISOString(),
  }),
});

export const apiRateLimiter = buildLimiter(15 * 60 * 1000, 600, 'Too many requests. Please try again later.');
export const aiRateLimiter = buildLimiter(60 * 1000, 20, 'Too many AI requests. Please try again shortly.');
export const uploadRateLimiter = buildLimiter(60 * 60 * 1000, 30, 'Too many image uploads. Please try again later.');
export const contactRateLimiter = buildLimiter(60 * 60 * 1000, 10, 'Too many contact messages. Please try again later.');

export const authRateLimiter = buildLimiter(env.rateLimit.authWindowMs, env.rateLimit.authMax,
  'Too many authentication attempts. Please try again later.');
