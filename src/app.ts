import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './modules/auth/auth.route.js';
import adminRoutes from './modules/admin/admin.route.js';
import courseRoutes from './modules/course/course.route.js';
import enrollmentRoutes from './modules/enrollment/enrollment.route.js';
import paymentRoutes, {
  paymentCallbacks,
} from './modules/payment/payment.route.js';
import dashboardRoutes from './modules/dashboard/dashboard.route.js';
import { sendResponse } from './utils/sendResponse.js';

const app = express();

// Payment callbacks
app.use(
  '/api/payments',
  express.urlencoded({ extended: false, limit: '20kb' }),
  paymentCallbacks
);

// Global rate limiter
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    message: {
      success: false,
      message: 'Too many requests. Try again later.',
    },
  })
);

// Authentication rate limiter
app.use(
  ['/api/auth/register', '/api/auth/login', '/api/auth/google'],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: {
      success: false,
      message: 'Too many authentication attempts.',
    },
  })
);

// Global middlewares
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  return sendResponse(res, 200, 'CourseNest API is running');
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/dashboard', dashboardRoutes);

export default app;