import prisma from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type {
  CreateCourseInput,
  UpdateCourseInput,
  CourseQuery,
} from './course.validation.js';

export function createCourse(input: CreateCourseInput, instructorId: string) {
  return prisma.course.create({
    data: { ...input, instructorId },
  });
}

export async function listCourses(query: CourseQuery) {
  const { search, category, sort, page, limit } = query;

  const where: Prisma.CourseWhereInput = {};

  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (category) {
    where.category = { equals: category, mode: 'insensitive' };
  }

  let orderBy: Prisma.CourseOrderByWithRelationInput = { createdAt: 'desc' };

  if (sort === 'price-asc') {
    orderBy = { price: 'asc' };
  }

  if (sort === 'price-desc') {
    orderBy = { price: 'desc' };
  }

  const courses = await prisma.course.findMany({
    where,
    orderBy: [orderBy, { id: 'asc' }],
    skip: (page - 1) * limit,
    take: limit,
    include: {
      instructor: { select: { id: true, name: true } },
    },
  });

  const total = await prisma.course.count({ where });

  return {
    courses,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export function getCourse(id: string) {
  return prisma.course.findUnique({
    where: { id },
    include: {
      instructor: { select: { id: true, name: true } },
    },
  });
}

export function listMyCourses(instructorId: string) {
  return prisma.course.findMany({
    where: { instructorId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateCourse(
  id: string,
  instructorId: string,
  input: UpdateCourseInput,
) {
  const result = await prisma.course.updateMany({
    where: { id, instructorId },
    data: input,
  });

  return result.count > 0;
}

export async function deleteCourse(id: string, instructorId: string) {
  const result = await prisma.course.deleteMany({
    where: { id, instructorId },
  });

  return result.count > 0;
}