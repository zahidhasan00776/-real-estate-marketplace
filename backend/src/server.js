import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendEnvPath = path.resolve(__dirname, '../.env');
let disconnectDatabaseOnStartupFailure = async () => {};

// Load backend/.env before importing modules that read process.env.
dotenv.config({ path: backendEnvPath });

const startServer = async () => {
  const { env } = await import('./config/env.js');
  const { connectDatabase, disconnectDatabase } = await import('./config/db.js');
  disconnectDatabaseOnStartupFailure = disconnectDatabase;

  const mongoUriLooksConfigured = /^mongodb\+srv:\/\//i.test(env.mongodbUri)
    && !/<username>|<password>|<cluster>|YOUR_CLUSTER_HOST|USERNAME:PASSWORD|DATABASE_NAME/i.test(env.mongodbUri);
  if (!mongoUriLooksConfigured) {
    const issue = env.mongodbUri ? 'replace_template_with_atlas_uri' : 'missing';
    const error = new Error('A MongoDB Atlas mongodb+srv URI is required before the API can start');
    error.code = 'MONGODB_URI_UNCONFIGURED';
    error.safeDetails = { variable: 'MONGODB_URI', envFile: backendEnvPath, issue };
    throw error;
  }

  if (env.nodeEnv === 'production') {
    const required = {
      JWT_SECRET: Boolean(env.jwt.secret) && !env.jwt.secret.startsWith('replace_with_'),
      CORS_ORIGINS: Boolean(process.env.CORS_ORIGINS?.trim()),
      AI_SERVICE_API_KEY: Boolean(env.aiService.apiKey) && !env.aiService.apiKey.startsWith('replace_with_'),
    };
    const missing = Object.entries(required).filter(([, configured]) => !configured).map(([key]) => key);
    if (missing.length) {
      const error = new Error(`Missing production configuration: ${missing.join(', ')}`);
      error.code = 'PRODUCTION_CONFIG_MISSING';
      error.safeDetails = missing;
      throw error;
    }
  }

  // Do not bind the API until Atlas is reachable.
  await connectDatabase();

  const { configureCloudinary, verifyCloudinaryCredentials } = await import('./config/cloudinary.js');
  try {
    const cloudinaryState = configureCloudinary();
    if (!cloudinaryState.configured) {
      console.warn('[Cloudinary] CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are missing or placeholders; image uploads are disabled.');
    } else {
      const validation = await verifyCloudinaryCredentials();
      if (!validation.authenticated) {
        console.warn('[Cloudinary] Credential verification failed; image uploads are disabled.', { code: validation.errorCode });
      }
    }
  } catch (error) {
    console.warn('[Cloudinary] Initialization failed; image uploads are disabled.', { name: error.name, code: error.code || 'CLOUDINARY_INIT_FAILED' });
  }

  const { default: app } = await import('./app.js');

  const server = app.listen(env.port);
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
  } catch (error) {
    server.close(() => {});
    if (error.code === 'EADDRINUSE') {
      error.message = `Port ${env.port} is already in use. Stop the existing project backend or set a different PORT in backend/.env.`;
      error.safeDetails = { port: env.port };
    }
    throw error;
  }

  console.log(`[Backend] Express server listening on port ${env.port} (${env.nodeEnv})`);

  server.on('error', (error) => {
    console.error('[Backend] HTTP server error', { code: error.code || 'SERVER_ERROR', port: env.port });
  });

  const shutdown = async (signal) => {
    console.log(`\n[Backend] ${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      console.log('[Backend] Shutdown complete.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch(async (error) => {
  console.error('[Backend] Startup failed', {
    name: error.name,
    code: error.code || 'STARTUP_FAILED',
    details: error.safeDetails,
  });
  try {
    await disconnectDatabaseOnStartupFailure();
  } catch {
    // Startup is already failing; avoid masking the actionable server error.
  }
  process.exitCode = 1;
});
