import { Router, raw } from 'express';
import { uploadImage } from './course.image.js';
import { sendResponse } from '../../utils/sendResponse.js';
import {
  verifyAuth,
  allowRoles,
} from '../../middlewares/auth.middleware.js';
import {
  create,
  getAll,
  getOne,
  getMine,
  update,
  remove,
} from './course.controller.js';

const router = Router();

// Image Upload Configuration
const readImage = raw({
  type: [
    'image/jpeg',
    'image/png',
    'image/webp',
  ],
  limit: '2mb',
  inflate: false,
});

// Upload Course Image
router.post(
  '/image',
  verifyAuth,
  allowRoles('INSTRUCTOR'),
  (req, res, next) => {
    readImage(req, res, (error) => {
      if (error) {
        return sendResponse(
          res,
          413,
          'Upload an image up to 2 MB.'
        );
      }

      next();
    });
  },
  uploadImage
);

// Public Routes
router.get('/', getAll);

// Instructor Courses
router.get(
  '/mine',
  verifyAuth,
  allowRoles('INSTRUCTOR'),
  getMine
);

// Course Details
router.get('/:id', getOne);

// Create Course
router.post(
  '/',
  verifyAuth,
  allowRoles('INSTRUCTOR'),
  create
);

// Update Course
router.patch(
  '/:id',
  verifyAuth,
  allowRoles('INSTRUCTOR'),
  update
);

// Delete Course
router.delete(
  '/:id',
  verifyAuth,
  allowRoles('INSTRUCTOR'),
  remove
);

export default router;