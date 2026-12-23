import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { sendResponse } from '../../utils/sendResponse.js';
import {
  createCourseSchema,
  updateCourseSchema,
  courseIdSchema,
  courseQuerySchema,
} from './course.validation.js';
import {
  createCourse,
  listCourses,
  getCourse,
  listMyCourses,
  updateCourse,
  deleteCourse,
} from './course.service.js';

export async function create(req: Request, res: Response) {
  try {
    const result = createCourseSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, result.error.issues[0]?.message ?? 'Invalid course data');
    }

    const course = await createCourse(result.data, res.locals.user.id);

    return sendResponse(res, 201, 'Course created', course);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getAll(req: Request, res: Response) {
  try {
    const result = courseQuerySchema.safeParse(req.query);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid query parameters');
    }

    const data = await listCourses(result.data);

    return sendResponse(res, 200, 'Courses retrieved', data);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getOne(req: Request, res: Response) {
  try {
    const id = courseIdSchema.safeParse(req.params.id);

    if (!id.success) {
      return sendResponse(res, 400, 'Invalid course ID');
    }

    const course = await getCourse(id.data);

    if (!course) {
      return sendResponse(res, 404, 'Course not found');
    }

    return sendResponse(res, 200, 'Course retrieved', course);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getMine(_req: Request, res: Response) {
  try {
    const courses = await listMyCourses(res.locals.user.id);

    return sendResponse(res, 200, 'My courses retrieved', courses);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function update(req: Request, res: Response) {
  try {
    const id = courseIdSchema.safeParse(req.params.id);
    const result = updateCourseSchema.safeParse(req.body);

    if (!id.success || !result.success) {
      return sendResponse(res, 400, 'Invalid course ID or data');
    }

    const updated = await updateCourse(id.data, res.locals.user.id, result.data);

    if (!updated) {
      return sendResponse(res, 404, 'Course not found');
    }

    return sendResponse(res, 200, 'Course updated');
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function remove(req: Request, res: Response) {
  try {
    const id = courseIdSchema.safeParse(req.params.id);

    if (!id.success) {
      return sendResponse(res, 400, 'Invalid course ID');
    }

    const deleted = await deleteCourse(id.data, res.locals.user.id);

    if (!deleted) {
      return sendResponse(res, 404, 'Course not found');
    }

    return sendResponse(res, 200, 'Course deleted');
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      return sendResponse(res, 409, 'Cannot delete a course with enrollments');
    }

    return sendResponse(res, 500, 'Internal server error');
  }
}