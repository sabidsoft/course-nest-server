import { Router } from 'express';
import { verifyAuth, allowRoles } from '../../middlewares/auth.middleware.js';
import { getStats } from './dashboard.controller.js';

const router = Router();

router.get('/stats', verifyAuth, allowRoles('STUDENT', 'INSTRUCTOR', 'ADMIN'), getStats);

export default router;
