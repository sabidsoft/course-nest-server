import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
} from './auth.controller.js';
import { googleLogin } from './google.controller.js';
import { verifyAuth } from '../../middlewares/auth.middleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.post('/logout', logout);
router.get('/me', verifyAuth, getMe);

export default router;