import { Router } from 'express';
import {
  verifyAuth,
  allowRoles,
} from '../../middlewares/auth.middleware.js';

import {
  getUsers,
  changeRole,
  changeBlock,
} from './admin.controller.js';

const router = Router();

router.use(verifyAuth, allowRoles('ADMIN'));

router.get('/users', getUsers);
router.patch('/users/:id/role', changeRole);
router.patch('/users/:id/block', changeBlock);

export default router;