import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { sendResponse } from '../../utils/sendResponse.js';
import {
  createEnrollmentSchema,
  enrollmentIdSchema
} from './enrollment.validation.js';

import {
  createEnrollment,
  listMyEnrollments,
  listInstructorEnrollments,
  listAllEnrollments,
  cancelEnrollment,
  completeEnrollment,
  deleteEnrollment,
} from './enrollment.service.js';

export async function create(req: Request, res: Response) {
  try {
    const result = createEnrollmentSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid course ID');
    }

    const enrollment = await createEnrollment(
      res.locals.user.id,
      result.data.courseId
    );

    if (!enrollment) {
      return sendResponse(res, 404, 'Course not found');
    }

    return sendResponse(res, 201, 'Enrollment created', enrollment);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return sendResponse(res, 409, 'Enrollment already exists');
      }

      if (error.code === 'P2003') {
        return sendResponse(res, 409, 'Course or student is unavailable');
      }
    }

    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getMine(_req: Request, res: Response) {
  try {
    const enrollments = await listMyEnrollments(res.locals.user.id);

    return sendResponse(res, 200, 'My enrollments retrieved', enrollments);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getInstructorEnrollments(_req: Request, res: Response) {
  try {
    const enrollments = await listInstructorEnrollments(res.locals.user.id);

    return sendResponse(res, 200, 'Enrolled students retrieved', enrollments);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function getAll(_req: Request, res: Response) {
  try {
    const enrollments = await listAllEnrollments();

    return sendResponse(res, 200, 'Enrollments retrieved', enrollments);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function cancel(req: Request, res: Response) {
  try {
    const id = enrollmentIdSchema.safeParse(req.params.id);

    if (!id.success) {
      return sendResponse(res, 400, 'Invalid enrollment ID');
    }

    const updated = await cancelEnrollment(id.data, res.locals.user.id);

    if (!updated) {
      return sendResponse(res, 404, 'Pending enrollment not found');
    }

    return sendResponse(res, 200, 'Enrollment cancelled');
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function complete(req: Request, res: Response) {
  try {
    const id = enrollmentIdSchema.safeParse(req.params.id);

    if (!id.success) {
      return sendResponse(res, 400, 'Invalid enrollment ID');
    }

    const updated = await completeEnrollment(id.data, res.locals.user.id);

    if (!updated) {
      return sendResponse(res, 404, 'Paid enrollment not found');
    }

    return sendResponse(res, 200, 'Enrollment completed');
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function remove(req: Request, res: Response) {
  try {
    const id = enrollmentIdSchema.safeParse(req.params.id);

    if (!id.success) {
      return sendResponse(res, 400, 'Invalid enrollment ID');
    }

    const deleted = await deleteEnrollment(id.data, res.locals.user.id);

    if (!deleted) {
      return sendResponse(res, 404, 'Cancelled enrollment not found');
    }

    return sendResponse(res, 200, 'Enrollment deleted');
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}