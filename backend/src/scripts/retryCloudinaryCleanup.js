import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { configureCloudinary, cloudinary, getCloudinaryStatus } from '../config/cloudinary.js';
import { AssetCleanupTask } from '../models/AssetCleanupTask.js';
import { PropertyImageAsset } from '../models/PropertyImageAsset.js';

const main = async () => {
  if (!/^mongodb\+srv:\/\//i.test(env.mongodbUri || '') || /<username>|<password>|<cluster>|YOUR_CLUSTER_HOST|USERNAME:PASSWORD|DATABASE_NAME|replace_with_/i.test(env.mongodbUri || '')) {
    throw Object.assign(new Error('Configure MongoDB Atlas before retrying image cleanup'), { code: 'MONGODB_URI_UNCONFIGURED' });
  }
  configureCloudinary();
  if (!getCloudinaryStatus().configured) {
    throw Object.assign(new Error('Configure Cloudinary before retrying image cleanup'), { code: 'CLOUDINARY_NOT_CONFIGURED' });
  }
  await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 10000 });
  try {
    const staleBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const abandonedUploads = await PropertyImageAsset.find({ listingId: null, createdAt: { $lt: staleBefore } }).limit(100);
    let abandonedCleaned = 0;
    for (const asset of abandonedUploads) {
      const results = await Promise.allSettled([cloudinary.uploader.destroy(asset.publicId, { resource_type: 'image' })]);
      const result = results[0];
      const deleted = result.status === 'fulfilled' && ['ok', 'not found'].includes(result.value?.result);
      if (!deleted) {
        await AssetCleanupTask.create({
          publicIds: [asset.publicId],
          reason: 'abandoned_upload',
          requestedBy: asset.owner,
          lastErrorCode: 'CLOUDINARY_DELETE_FAILED',
        });
      }
      await asset.deleteOne();
      abandonedCleaned += 1;
    }
    const tasks = await AssetCleanupTask.find({ status: 'pending' }).sort({ createdAt: 1 }).limit(100);
    let completed = 0;
    let stillPending = 0;
    for (const task of tasks) {
      const results = await Promise.allSettled(task.publicIds.map((id) => cloudinary.uploader.destroy(id, { resource_type: 'image' })));
      const remaining = task.publicIds.filter((_id, index) => {
        const result = results[index];
        return !(result.status === 'fulfilled' && ['ok', 'not found'].includes(result.value?.result));
      });
      task.publicIds = remaining;
      task.attempts += 1;
      task.lastErrorCode = remaining.length ? 'CLOUDINARY_DELETE_FAILED' : '';
      if (!remaining.length) {
        task.status = 'completed';
        completed += 1;
      } else {
        stillPending += 1;
      }
      await task.save();
    }
    console.log(JSON.stringify({ abandonedUploadsProcessed: abandonedCleaned, cleanupTasksScanned: tasks.length, completed, stillPending }));
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error) => {
  console.error(JSON.stringify({ check: 'cloudinary_cleanup_retry', passed: false, code: error.code || 'CLEANUP_FAILED', name: error.name }));
  process.exitCode = 1;
});
