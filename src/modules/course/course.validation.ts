import * as z from 'zod';

export const courseIdSchema = z.uuid();

export const createCourseSchema = z.strictObject({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  category: z.string().trim().min(2).max(80),
  price: z.number().int().min(10).max(500000),
  duration: z.string().trim().min(2).max(50),
  imageUrl: z.url()
    .refine((url) => /^https?:\/\//i.test(url))
    .nullable()
    .optional(),
});

export const updateCourseSchema = createCourseSchema.partial()
  .refine((data) => Object.keys(data).length > 0);

export const courseQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  category: z.string().trim().max(80).optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type CourseQuery = z.infer<typeof courseQuerySchema>;