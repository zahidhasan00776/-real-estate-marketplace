import mongoose from 'mongoose';
import dns from 'dns';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const isPlaceholderUri = (uri) =>
  !/^mongodb\+srv:\/\//i.test(uri || '')
  || /<username>|<password>|<cluster>|YOUR_CLUSTER_HOST|USERNAME:PASSWORD|DATABASE_NAME/i.test(uri || '');

let listenersRegistered = false;
let connectionPromise = null;
let atlasSrvRecords = null;

export const ensureAtlasSrvResolution = async (uri = env.mongodbUri) => {
  if (atlasSrvRecords) return atlasSrvRecords;
  const parsedUri = new URL(uri);
  if (parsedUri.protocol !== 'mongodb+srv:') {
    const error = new Error('MONGODB_URI must use the MongoDB Atlas mongodb+srv format');
    error.code = 'MONGODB_URI_INVALID_SCHEME';
    throw error;
  }

  const srvName = `_mongodb._tcp.${parsedUri.hostname}`;
  try {
    atlasSrvRecords = await dns.promises.resolveSrv(srvName);
    return atlasSrvRecords;
  } catch (systemResolverError) {
    const originalServers = dns.getServers();
    const fallbackServers = env.mongodbDnsFallbackServers;
    if (!fallbackServers.length) throw systemResolverError;

    try {
      dns.setServers(fallbackServers);
      atlasSrvRecords = await dns.promises.resolveSrv(srvName);
      console.warn('[MongoDB] System DNS could not resolve Atlas SRV; using configured DNS fallback servers.');
      return atlasSrvRecords;
    } catch (fallbackError) {
      dns.setServers(originalServers);
      const error = new Error('MongoDB Atlas DNS SRV lookup failed');
      error.code = fallbackError.code || systemResolverError.code || 'MONGODB_DNS_FAILED';
      throw error;
    }
  }
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log('[MongoDB] Connected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error', { name: err.name, code: err.code });
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected');
  });
};

export const connectDatabase = async () => {
  if (isPlaceholderUri(env.mongodbUri)) {
    const error = new Error('A valid MongoDB Atlas URI is required before the API can start');
    error.code = 'MONGODB_URI_UNCONFIGURED';
    error.safeDetails = { variable: 'MONGODB_URI', issue: env.mongodbUri ? 'replace_template_with_atlas_uri' : 'missing' };
    throw error;
  }

  if (mongoose.connection.readyState === 1) return { connected: true };
  if (connectionPromise) return connectionPromise;

  registerConnectionListeners();

  const uriDatabaseName = (() => {
    try {
      return decodeURIComponent(new URL(env.mongodbUri).pathname.slice(1).split('/')[0] || '');
    } catch {
      return '';
    }
  })();

  connectionPromise = ensureAtlasSrvResolution(env.mongodbUri).then(() => mongoose.connect(env.mongodbUri, {
    dbName: env.mongodbDatabase || uriDatabaseName || 'real_estate_marketplace',
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  })).then(() => ({ connected: true })).catch((cause) => {
    const error = new Error('MongoDB Atlas connection failed');
    error.code = cause.code || 'MONGODB_CONNECTION_FAILED';
    error.cause = cause;
    console.error('[MongoDB] Initial connection failed', { name: cause.name, code: cause.code || 'CONNECTION_FAILED' });
    throw error;
  }).finally(() => {
    connectionPromise = null;
  });

  return connectionPromise;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export const getDatabaseStatus = () => {
  if (isPlaceholderUri(env.mongodbUri)) {
    return {
      configured: false,
      state: 'unconfigured',
      host: null,
      database: null,
    };
  }

  const readyState = mongoose.connection.readyState;
  return {
    configured: true,
    state: READY_STATE_LABELS[readyState] || 'unknown',
    host: mongoose.connection.host || null,
    database: mongoose.connection.db?.databaseName || mongoose.connection.name || null,
  };
};
