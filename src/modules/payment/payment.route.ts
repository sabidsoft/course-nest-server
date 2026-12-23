import { Router } from 'express';
import {
  verifyAuth,
  allowRoles,
} from '../../middlewares/auth.middleware.js';

import {
  checkout,
  verify,
  success,
  ipn,
  unsuccessful,
  getAll,
} from './payment.controller.js';

export const paymentCallbacks = Router();

paymentCallbacks.post('/success', success);
paymentCallbacks.post('/ipn', ipn);
paymentCallbacks.post('/fail', unsuccessful);
paymentCallbacks.post('/cancel', unsuccessful);

const router = Router();

router.use(verifyAuth);

router.post('/checkout', allowRoles('STUDENT'), checkout);
router.post('/:id/verify', allowRoles('STUDENT'), verify);
router.get('/', allowRoles('ADMIN'), getAll);

export default router;