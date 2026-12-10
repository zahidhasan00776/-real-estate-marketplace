import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';
import { getCloudinaryStatus } from '../config/cloudinary.js';
import { checkAiServiceHealth } from '../services/aiClient.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth = asyncHandler(async (_req, res) => {
  const { configured, state } = getDatabaseStatus();

  return ApiResponse.send(
    res,
    200,
    {
      service: 'real-estate-marketplace-backend',
      status: 'healthy',
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      database: { configured, state },
      cloudinary: getCloudinaryStatus(),
    },
    'Backend service is running'
  );
});

export const getSystemHealth = asyncHandler(async (_req, res) => {
  const { configured, state } = getDatabaseStatus();
  const database = { configured, state };
  const aiService = await checkAiServiceHealth();

  const overallStatus =
    aiService.reachable && aiService.status === 'healthy' && database.state === 'connected'
      ? 'healthy'
      : 'degraded';

  return ApiResponse.send(
    res,
    200,
    {
      overallStatus,
      services: {
        backend: {
          status: 'healthy',
          environment: env.nodeEnv,
          port: env.port,
          uptimeSeconds: Math.round(process.uptime()),
        },
        database,
        aiService,
        cloudinary: getCloudinaryStatus(),
      },
    },
    'System health check completed'
  );
});
