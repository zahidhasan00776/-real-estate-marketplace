import { Router } from 'express';
import {
  changeMyPassword,
  getUserById,
  getMyProfile,
  listUsers,
  updateMyProfile,
  updateUserRole,
  updateUserStatus,
} from '../controllers/userController.js';
import {
  authenticate,
  authorizeRoles,
  requireDatabaseConnected,
} from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { USER_ROLES } from '../models/index.js';
import {
  changePasswordSchema,
  updateProfileSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from '../validators/userValidators.js';

const router = Router();

router.use(requireDatabaseConnected);
router.use(authenticate);

// Authenticated user self-service profile routes
router.get('/me', getMyProfile);
router.patch('/me', validateRequest(updateProfileSchema), updateMyProfile);
router.patch('/me/password', validateRequest(changePasswordSchema), changeMyPassword);

// Administrator user management routes
router.get('/', authorizeRoles(USER_ROLES.ADMIN), listUsers);
router.get('/:id', authorizeRoles(USER_ROLES.ADMIN), validateRequest(userIdParamSchema), getUserById);
router.patch(
  '/:id/status',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest(updateUserStatusSchema),
  updateUserStatus
);
router.patch(
  '/:id/role',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest(updateUserRoleSchema),
  updateUserRole
);

export default router;
