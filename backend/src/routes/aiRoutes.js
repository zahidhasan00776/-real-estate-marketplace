import { Router } from 'express';
import { authenticate, authorizeRoles, requireDatabaseConnected } from '../middlewares/authMiddleware.js';
import { USER_ROLES } from '../models/index.js';
import { parseNaturalSearch, draftListingDescription, explainListingMatch, semanticSearch, estimateListingPrice, estimateDraftPrice } from '../controllers/aiController.js';

const router = Router();
router.post('/search', parseNaturalSearch);
router.post('/semantic-search', requireDatabaseConnected, semanticSearch);
router.post('/description', authenticate, authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN), draftListingDescription);
router.post('/price-estimate', authenticate, authorizeRoles(USER_ROLES.BUYER, USER_ROLES.OWNER, USER_ROLES.ADMIN), requireDatabaseConnected, estimateListingPrice);
router.post('/price-estimate/draft', authenticate, authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN), requireDatabaseConnected, estimateDraftPrice);
router.post('/explain', requireDatabaseConnected, explainListingMatch);
export default router;
