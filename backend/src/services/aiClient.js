import axios from 'axios';
import { env } from '../config/env.js';

export const aiHttpClient = axios.create({
  baseURL: env.aiService.url,
  timeout: env.aiService.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
    'X-Service-Client': 'real-estate-backend',
    ...(env.aiService.apiKey ? { 'X-Service-API-Key': env.aiService.apiKey } : {}),
  },
});

export const checkAiServiceHealth = async () => {
  const startedAt = Date.now();
  try {
    const response = await aiHttpClient.get('/api/v1/health', { timeout: 4000 });
    return {
      reachable: true,
      status: response.data?.data?.status || 'healthy',
      latencyMs: Date.now() - startedAt,
      details: response.data?.data || null,
    };
  } catch (error) {
    return {
      reachable: false,
      status: 'unreachable',
      latencyMs: Date.now() - startedAt,
      error: error.code || 'AI_UNAVAILABLE',
    };
  }
};

export const aiRequest = async (path, data) => {
  const endpoint = path.startsWith('ml/') ? `/api/v1/${path}` : `/api/v1/ai/${path}`;
  const response = await aiHttpClient.post(endpoint, data, {
    timeout: env.aiService.timeoutMs,
  });
  return response.data?.data;
};

// Contributor: RATIB HASAN
