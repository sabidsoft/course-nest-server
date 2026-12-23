import express from 'express';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './modules/auth/auth.route.js';
import { sendResponse } from './utils/sendResponse.js';

const app = express();

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  message: { success: false, message: 'Too many requests. Try again later.' },
}));

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { success: false, message: 'Too many authentication attempts.' },
}));

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  return sendResponse(res, 200, 'CourseNest API is running');
});

app.use('/api/auth', authRoutes);

export default app;