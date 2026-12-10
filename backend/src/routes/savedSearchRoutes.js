import { Router } from 'express';
import {
  createSavedSearch,
  createSavedSearchSchema,
  deleteSavedSearch,
  getMySavedSearches,
  savedSearchIdParamSchema,
} from '../controllers/savedSearchController.js';
import { authenticate, requireDatabaseConnected } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = Router();

router.use(requireDatabaseConnected);
router.use(authenticate);

router.get('/', getMySavedSearches);
router.post('/', validateRequest(createSavedSearchSchema), createSavedSearch);
router.delete('/:id', validateRequest(savedSearchIdParamSchema), deleteSavedSearch);

export default router;
