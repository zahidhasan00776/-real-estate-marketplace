import { Router } from 'express';
import { createContactSchema, submitContactMessage } from '../controllers/contactController.js';
import { requireDatabaseConnected } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { contactRateLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

router.use(requireDatabaseConnected);
router.post('/', contactRateLimiter, validateRequest(createContactSchema), submitContactMessage);

export default router;
