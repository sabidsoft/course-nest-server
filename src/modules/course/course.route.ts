import { Router } from 'express';
import { verifyAuth, allowRoles } from '../../middlewares/auth.middleware.js';
import { create, getAll, getOne, getMine, update, remove } from './course.controller.js';

const router = Router();

router.get('/', getAll);
router.get('/mine', verifyAuth, allowRoles('INSTRUCTOR'), getMine);
router.get('/:id', getOne);

router.post('/', verifyAuth, allowRoles('INSTRUCTOR'), create);
router.patch('/:id', verifyAuth, allowRoles('INSTRUCTOR'), update);
router.delete('/:id', verifyAuth, allowRoles('INSTRUCTOR'), remove);

export default router;