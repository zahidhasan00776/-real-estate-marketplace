import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export const validateRequest = (schemas = {}) => (req, _res, next) => {
  try {
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    return next();
  } catch (err) {
    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new ApiError(400, details[0]?.message || 'Validation failed', 'VALIDATION_ERROR', details));
    }
    return next(err);
  }
};
