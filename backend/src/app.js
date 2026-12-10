import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import v1Routes from './routes/index.js';
import { getHealth } from './controllers/healthController.js';
import { notFoundHandler } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { apiRateLimiter, aiRateLimiter } from './middlewares/rateLimiter.js';

const app = express();

// Render terminates TLS at one trusted proxy hop and supplies X-Forwarded-* headers.
if (env.nodeEnv === 'production') app.set('trust proxy', 1);

// Security & logging middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());
// Keep request paths, query strings, IP addresses, and headers out of access logs.
app.use(morgan(':method :status :response-time ms'));

// Body parsing
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb', parameterLimit: 100 }));

// Liveness & API routes
app.get('/health', getHealth);
app.use('/api/v1', apiRateLimiter);
app.use('/api/v1/ai', aiRateLimiter);
app.use('/api/v1', v1Routes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
