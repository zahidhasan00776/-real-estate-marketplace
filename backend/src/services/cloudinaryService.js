import { cloudinary, getCloudinaryStatus } from '../config/cloudinary.js';
import { AssetCleanupTask } from '../models/AssetCleanupTask.js';
import { PropertyImageAsset } from '../models/PropertyImageAsset.js';
import { ApiError } from '../utils/ApiError.js';

const uploadBufferToCloudinary = (buffer, folder = 'real-estate-marketplace/properties') =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });

export const uploadPropertyImages = async (files = [], ownerId) => {
  const cloudinaryStatus = getCloudinaryStatus();
  if (!cloudinaryStatus.configured || cloudinaryStatus.authenticated !== true) {
    throw new ApiError(
      503,
      cloudinaryStatus.errorCode === 'CLOUDINARY_AUTH_REJECTED'
        ? 'Cloudinary rejected the configured credentials; image uploads are temporarily disabled'
        : 'Cloudinary image storage is not available',
      cloudinaryStatus.errorCode || 'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, 'Please select at least one image to upload', 'NO_IMAGES_PROVIDED');
  }
  if (!ownerId) throw new ApiError(401, 'An authenticated uploader is required', 'UNAUTHORIZED');

  const results = await Promise.allSettled(files.map((file) => uploadBufferToCloudinary(file.buffer)));
  const uploaded = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  const failures = results.filter((result) => result.status === 'rejected');
  if (failures.length) {
    const cleanup = await deleteCloudinaryImages(uploaded.map((image) => image.publicId));
    if (cleanup.failedPublicIds.length) {
      await AssetCleanupTask.create({
        publicIds: cleanup.failedPublicIds,
        reason: 'upload_rollback',
        lastErrorCode: 'CLOUDINARY_DELETE_FAILED',
      });
    }
    throw new ApiError(502, 'One or more images could not be uploaded. Any completed uploads were rolled back where possible.', 'CLOUDINARY_UPLOAD_FAILED', {
      cleanupQueued: cleanup.failedPublicIds.length > 0,
    });
  }
  try {
    const assets = await PropertyImageAsset.insertMany(uploaded.map((image) => ({
      owner: ownerId,
      url: image.url,
      publicId: image.publicId,
    })), { ordered: true });
    return uploaded.map((image, index) => ({ ...image, assetId: assets[index]._id }));
  } catch {
    await PropertyImageAsset.deleteMany({ owner: ownerId, publicId: { $in: uploaded.map((image) => image.publicId) } });
    const cleanup = await deleteCloudinaryImages(uploaded.map((image) => image.publicId));
    if (cleanup.failedPublicIds.length) {
      await AssetCleanupTask.create({ publicIds: cleanup.failedPublicIds, reason: 'upload_record_failed', lastErrorCode: 'DATABASE_WRITE_FAILED' });
    }
    throw new ApiError(503, 'Uploaded images could not be registered. Retry the upload.', 'IMAGE_RECORD_FAILED');
  }
};

export const deleteCloudinaryImages = async (publicIds = []) => {
  const validIds = [...new Set(publicIds.filter(Boolean))];
  if (validIds.length === 0) return { deletedPublicIds: [], failedPublicIds: [] };
  if (!getCloudinaryStatus().configured) return { deletedPublicIds: [], failedPublicIds: validIds };

  const results = await Promise.allSettled(validIds.map((id) => cloudinary.uploader.destroy(id, { resource_type: 'image' })));
  const deletedPublicIds = [];
  const failedPublicIds = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled' && ['ok', 'not found'].includes(result.value?.result)) {
      deletedPublicIds.push(validIds[index]);
    } else {
      failedPublicIds.push(validIds[index]);
    }
  });
  return { deletedPublicIds, failedPublicIds };
};

export const queueCloudinaryCleanup = async ({ listingId = null, publicIds = [], reason, requestedBy = null }) => {
  const uniqueIds = [...new Set(publicIds.filter(Boolean))];
  if (!uniqueIds.length) return null;
  return AssetCleanupTask.create({ listingId, publicIds: uniqueIds, reason, requestedBy, lastErrorCode: 'CLOUDINARY_DELETE_FAILED' });
};
