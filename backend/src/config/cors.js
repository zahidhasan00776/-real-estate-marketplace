import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

export const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (curl, server-to-server, Postman) with no Origin header
    if (!origin) {
      return callback(null, true);
    }

    if (env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new ApiError(403, 'Origin is not allowed by CORS policy', 'CORS_FORBIDDEN')
    );
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};
