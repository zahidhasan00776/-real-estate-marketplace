import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per image
const MAX_IMAGES_PER_UPLOAD = 10;

export const imageSignatureMatches = (mimeType, bytes) => {
  if (!Buffer.isBuffer(bytes)) return false;
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return false;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_IMAGES_PER_UPLOAD,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ApiError(
          400,
          'Only JPEG, PNG, and WebP property images are allowed',
          'INVALID_IMAGE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const uploadListingImagesMiddleware = (req, res, next) => {
  const handler = upload.array('images', MAX_IMAGES_PER_UPLOAD);
  handler(req, res, (err) => {
    if (!err) {
      const invalidSignature = (req.files || []).some((file) => !imageSignatureMatches(file.mimetype, file.buffer));
      if (invalidSignature) return next(new ApiError(400, 'Image content does not match an allowed image format', 'INVALID_IMAGE_CONTENT'));
      return next();
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each image must be 5 MB or smaller', 'FILE_TOO_LARGE'));
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return next(
          new ApiError(400, `You can upload at most ${MAX_IMAGES_PER_UPLOAD} images at once`, 'TOO_MANY_FILES')
        );
      }
      return next(new ApiError(400, err.message, 'UPLOAD_ERROR'));
    }
    return next(err);
  });
};
