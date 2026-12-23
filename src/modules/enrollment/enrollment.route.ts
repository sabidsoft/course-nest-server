import { Router } from 'express';
import { verifyAuth, allowRoles } from '../../middlewares/auth.middleware.js';

import {
  create,
  getMine,
  getInstructorEnrollments,
  getAll,
  cancel,
  complete,
  remove,
} from './enrollment.controller.js';

const router = Router();

router.use(verifyAuth);

router.post('/', allowRoles('STUDENT'), create);
router.get('/mine', allowRoles('STUDENT'), getMine);
router.get('/instructor', allowRoles('INSTRUCTOR'), getInstructorEnrollments);
router.get('/', allowRoles('ADMIN'), getAll);

router.patch('/:id/cancel', allowRoles('STUDENT'), cancel);
router.patch('/:id/complete', allowRoles('INSTRUCTOR'), complete);
router.delete('/:id', allowRoles('STUDENT'), remove);

export default router;