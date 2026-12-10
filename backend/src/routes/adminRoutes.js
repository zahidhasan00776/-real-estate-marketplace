import { Router } from 'express';
import {
  getAdminListings,
  getModerationRecords,
  getSystemStats,
  moderateListing,
  moderateListingSchema,
  listTaxonomies,
  createTaxonomy,
  updateTaxonomy,
  archiveTaxonomy,
  taxonomyIdParamSchema,
} from '../controllers/adminController.js';
import {
  authenticate,
  authorizeRoles,
  requireDatabaseConnected,
} from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { USER_ROLES } from '../models/index.js';

const router = Router();

router.use(requireDatabaseConnected);
router.use(authenticate);
router.use(authorizeRoles(USER_ROLES.ADMIN));

router.get('/stats', getSystemStats);
router.get('/listings', getAdminListings);
router.patch('/listings/:id/moderation', validateRequest(moderateListingSchema), moderateListing);
router.get('/moderation-records', getModerationRecords);
router.get('/taxonomies', listTaxonomies);
router.post('/taxonomies', createTaxonomy);
router.patch('/taxonomies/:id', validateRequest(taxonomyIdParamSchema), updateTaxonomy);
router.delete('/taxonomies/:id', validateRequest(taxonomyIdParamSchema), archiveTaxonomy);

export default router;
