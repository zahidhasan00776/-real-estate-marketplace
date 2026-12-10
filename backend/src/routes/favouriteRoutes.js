import { Router } from 'express';
import {
  addFavourite,
  addFavouriteSchema,
  getMyFavourites,
  listingIdFavouriteParamSchema,
  removeFavourite,
} from '../controllers/favouriteController.js';
import { authenticate, requireDatabaseConnected } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = Router();

router.use(requireDatabaseConnected);
router.use(authenticate);

router.get('/', getMyFavourites);
router.post('/', validateRequest(addFavouriteSchema), addFavourite);
router.delete('/:listingId', validateRequest(listingIdFavouriteParamSchema), removeFavourite);

export default router;
