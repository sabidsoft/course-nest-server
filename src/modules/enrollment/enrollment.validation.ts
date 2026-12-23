import * as z from 'zod';

export const enrollmentIdSchema = z.uuid();

export const createEnrollmentSchema = z.strictObject({
  courseId: z.uuid(),
});