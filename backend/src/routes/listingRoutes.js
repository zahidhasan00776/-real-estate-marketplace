import { Router } from 'express';
import {
  browseListings,
  createListing,
  deletePendingImageUpload,
  deleteListing,
  getCategoryStats,
  getFeaturedListings,
  getListingById,
  getMyListings,
  getPopularLocations,
  getRecentListings,
  getSimilarProperties,
  getTaxonomies,
  updateListing,
  uploadImages,
} from '../controllers/listingController.js';
import {
  authenticate,
  authorizeRoles,
  optionalAuthenticate,
  requireDatabaseConnected,
} from '../middlewares/authMiddleware.js';
import { uploadListingImagesMiddleware } from '../middlewares/uploadMiddleware.js';
import { uploadRateLimiter } from '../middlewares/rateLimiter.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { USER_ROLES } from '../models/index.js';
import {
  createListingSchema,
  browseListingsQuerySchema,
  listingIdParamSchema,
  imageAssetIdParamSchema,
  myListingsQuerySchema,
  similarListingsQuerySchema,
  updateListingSchema,
} from '../validators/listingValidators.js';

const router = Router();

router.use(requireDatabaseConnected);

// Public property discovery endpoints (strictly approved & active only)
router.get('/', validateRequest(browseListingsQuerySchema), browseListings);
router.get('/featured', getFeaturedListings);
router.get('/recent', getRecentListings);
router.get('/locations', getPopularLocations);
router.get('/categories', getCategoryStats);
router.get('/taxonomies', getTaxonomies);

// Owner / Admin protected endpoints
router.post(
  '/upload-images',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  uploadRateLimiter,
  uploadListingImagesMiddleware,
  uploadImages
);

router.delete(
  '/upload-images/:assetId',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  uploadRateLimiter,
  validateRequest(imageAssetIdParamSchema),
  deletePendingImageUpload
);

router.get(
  '/my',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  validateRequest(myListingsQuerySchema),
  getMyListings
);

router.post(
  '/',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  validateRequest(createListingSchema),
  createListing
);

router.get(
  '/:id/similar',
  validateRequest(similarListingsQuerySchema),
  validateRequest(listingIdParamSchema),
  getSimilarProperties
);

router.get(
  '/:id',
  optionalAuthenticate,
  validateRequest(listingIdParamSchema),
  getListingById
);

router.patch(
  '/:id',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  validateRequest(updateListingSchema),
  updateListing
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  validateRequest(listingIdParamSchema),
  deleteListing
);

export default router;
