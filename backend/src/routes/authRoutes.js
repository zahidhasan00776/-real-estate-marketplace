import { Router } from 'express';
import {
  getCurrentAuthUser,
  login,
  logout,
  register,
} from '../controllers/authController.js';
import {
  authenticate,
  requireDatabaseConnected,
} from '../middlewares/authMiddleware.js';
import { authRateLimiter } from '../middlewares/rateLimiter.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { loginSchema, registerSchema } from '../validators/authValidators.js';

const router = Router();

router.use(requireDatabaseConnected);

router.post('/register', authRateLimiter, validateRequest(registerSchema), register);
router.post('/login', authRateLimiter, validateRequest(loginSchema), login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getCurrentAuthUser);

export default router;
