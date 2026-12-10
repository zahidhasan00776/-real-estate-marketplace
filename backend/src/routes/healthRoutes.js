import { Router } from 'express';
import { getHealth, getSystemHealth } from '../controllers/healthController.js';

const router = Router();

router.get('/', getHealth);
router.get('/system', getSystemHealth);

export default router;
