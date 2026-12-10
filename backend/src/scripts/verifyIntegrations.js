import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { configureCloudinary, cloudinary, getCloudinaryStatus, verifyCloudinaryCredentials } from '../config/cloudinary.js';
import { ensureAtlasSrvResolution } from '../config/db.js';

const output = (name, details) => console.log(JSON.stringify({ check: name, ...details }));
const assertConfigured = () => {
  if (!/^mongodb\+srv:\/\//i.test(env.mongodbUri || '') || /<username>|<password>|<cluster>|YOUR_CLUSTER_HOST|USERNAME:PASSWORD|DATABASE_NAME|replace_with_/i.test(env.mongodbUri || '')) {
    const error = new Error('Configure a real MongoDB Atlas URI in backend/.env before running integration checks');
    error.code = 'MONGODB_URI_UNCONFIGURED';
    throw error;
  }
  if (!getCloudinaryStatus().configured) {
    const error = new Error('Configure Cloudinary credentials in backend/.env before running integration checks');
    error.code = 'CLOUDINARY_NOT_CONFIGURED';
    throw error;
  }
};

const uploadBuffer = (buffer, publicId) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({
    folder: 'real-estate-marketplace/properties',
    public_id: publicId,
    resource_type: 'image',
    transformation: [{ quality: 'auto', fetch_format: 'auto' }],
  }, (error, result) => error ? reject(error) : resolve(result));
  stream.end(buffer);
});

const png1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvfoAAAAASUVORK5CYII=', 'base64');
const resourceFromArg = (path) => fs.readFileSync(path);
const requirePassed = (name, passed, details = {}) => {
  output(name, { passed, ...details });
  if (!passed) throw Object.assign(new Error(`${name} check failed`), { code: `${name.toUpperCase()}_FAILED` });
};

const main = async () => {
  assertConfigured();
  configureCloudinary();
  const mongoUrl = new URL(env.mongodbUri);
  const databaseName = env.mongodbDatabase
    || decodeURIComponent(mongoUrl.pathname.slice(1).split('/')[0] || '')
    || 'real_estate_marketplace';
  output('configuration', {
    mongodbProtocol: mongoUrl.protocol,
    mongodbHost: mongoUrl.hostname,
    database: databaseName,
    cloudinaryConfigured: true,
  });

  const dnsServers = dns.getServers();
  if (mongoUrl.protocol === 'mongodb+srv:') {
    const records = await ensureAtlasSrvResolution(env.mongodbUri);
    requirePassed('mongodb_dns_srv', records.length > 0, { recordCount: records.length, dnsServers });
  } else {
    output('mongodb_dns_srv', { passed: false, errorCode: 'ATLAS_SRV_URI_REQUIRED', dnsServers });
    throw Object.assign(new Error('Use the MongoDB Atlas mongodb+srv URI for DNS SRV verification'), { code: 'ATLAS_SRV_URI_REQUIRED' });
  }

    const uploadedIds = [];
  let probeId;
  try {
    await mongoose.connect(env.mongodbUri, { dbName: databaseName, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    await mongoose.connection.db.admin().command({ ping: 1 });
    requirePassed('mongodb_connection', mongoose.connection.readyState === 1);

    probeId = `integration_${crypto.randomUUID()}`;
    const checks = mongoose.connection.db.collection('_integration_checks');
    await checks.insertOne({ _id: probeId, createdAt: new Date() });
    const readBack = await checks.findOne({ _id: probeId }, { projection: { _id: 1 } });
    if (!readBack) throw Object.assign(new Error('MongoDB read-after-write check failed'), { code: 'MONGODB_READ_FAILED' });
    requirePassed('mongodb_read_write', Boolean(readBack));

    const cloudinaryStatus = await verifyCloudinaryCredentials();
    requirePassed('cloudinary_api', cloudinaryStatus.authenticated === true, { errorCode: cloudinaryStatus.errorCode });

    const paths = process.argv.slice(2);
    const buffers = paths.length ? paths.map(resourceFromArg) : [png1x1, png1x1];
    const single = await uploadBuffer(buffers[0], `verify_${crypto.randomUUID()}_single`);
    uploadedIds.push(single.public_id);
    requirePassed('cloudinary_single_upload', single.secure_url?.startsWith('https://'), { returnedPublicId: Boolean(single.public_id) });

    const multiBuffers = buffers.length > 1 ? buffers : [buffers[0], png1x1];
    const uploaded = await Promise.all(multiBuffers.map((buffer, index) => uploadBuffer(buffer, `verify_${crypto.randomUUID()}_multi_${index + 1}`)));
    uploadedIds.push(...uploaded.map((image) => image.public_id));
    requirePassed('cloudinary_multiple_upload', uploaded.length > 1 && uploaded.every((image) => image.secure_url?.startsWith('https://')), { count: uploaded.length, returnedPublicIds: uploaded.every((image) => Boolean(image.public_id)) });

    let invalidImageRejected = false;
    try {
      const invalid = await uploadBuffer(Buffer.from('not an image'), `verify_${crypto.randomUUID()}_invalid`);
      uploadedIds.push(invalid.public_id);
    } catch {
      invalidImageRejected = true;
    }
    requirePassed('cloudinary_invalid_image_rejected', invalidImageRejected);

    const deletion = await Promise.all(uploadedIds.map((id) => cloudinary.uploader.destroy(id, { resource_type: 'image' })));
    requirePassed('cloudinary_delete', deletion.every((result) => result.result === 'ok' || result.result === 'not found'), { count: deletion.length });
    uploadedIds.length = 0;
  } finally {
    if (uploadedIds.length) {
      await Promise.allSettled(uploadedIds.map((id) => cloudinary.uploader.destroy(id, { resource_type: 'image' })));
      output('cloudinary_cleanup', { attempted: true, count: uploadedIds.length });
    }
    if (probeId && mongoose.connection.readyState === 1) {
      const result = await mongoose.connection.db.collection('_integration_checks').deleteOne({ _id: probeId });
      requirePassed('mongodb_probe_delete', result.deletedCount === 1);
    }
    await mongoose.disconnect();
  }
};

main().catch((error) => {
  output('integration_check', { passed: false, errorCode: error.code || 'INTEGRATION_CHECK_FAILED', errorName: error.name });
  process.exitCode = 1;
});
