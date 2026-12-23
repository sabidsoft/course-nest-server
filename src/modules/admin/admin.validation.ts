import * as z from 'zod';

export const userIdSchema = z.uuid();

export const roleSchema = z.strictObject({
  role: z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN']),
});

export const blockSchema = z.strictObject({
  isBlocked: z.boolean(),
});