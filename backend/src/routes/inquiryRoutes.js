import { Router } from 'express';
import {
  createInquiry,
  createInquirySchema,
  getReceivedInquiries,
  getSentInquiries,
  inquiryReplySchema,
  inquiryStatusSchema,
  replyToInquiry,
  updateInquiryStatus,
} from '../controllers/inquiryController.js';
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

router.post('/', validateRequest(createInquirySchema), createInquiry);
router.get('/sent', getSentInquiries);
router.get(
  '/received',
  authorizeRoles(USER_ROLES.OWNER, USER_ROLES.ADMIN),
  getReceivedInquiries
);
router.post('/:id/reply', validateRequest(inquiryReplySchema), replyToInquiry);
router.patch('/:id/status', validateRequest(inquiryStatusSchema), updateInquiryStatus);

export default router;
