import prisma from '../../config/prisma.js';

export async function createEnrollment(
  studentId: string,
  courseId: string
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
  });

  if (!course) {
    return null;
  }

  return prisma.enrollment.create({
    data: {
      studentId,
      courseId,
      amount: course.price,
    },
  });
}

export function listMyEnrollments(studentId: string) {
  return prisma.enrollment.findMany({
    where: { studentId },
    include: {
      course: true,
      payments: {
        select: {
          id: true,
          amount: true,
          currency: true,
          status: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export function listInstructorEnrollments(instructorId: string) {
  return prisma.enrollment.findMany({
    where: {
      course: { instructorId },
      status: { in: ['PAID', 'COMPLETED'] },
    },
    include: {
      course: true,
      student: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export function listAllEnrollments() {
  return prisma.enrollment.findMany({
    include: {
      course: true,
      student: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function cancelEnrollment(
  id: string,
  studentId: string
) {
  const result = await prisma.enrollment.updateMany({
    where: {
      id,
      studentId,
      status: 'PENDING',
    },
    data: { status: 'CANCELLED' },
  });

  return result.count > 0;
}

export async function completeEnrollment(
  id: string,
  instructorId: string
) {
  const result = await prisma.enrollment.updateMany({
    where: {
      id,
      course: { instructorId },
      status: 'PAID',
    },
    data: { status: 'COMPLETED' },
  });

  return result.count > 0;
}

export async function deleteEnrollment(
  id: string,
  studentId: string
) {
  const result = await prisma.enrollment.deleteMany({
    where: {
      id,
      studentId,
      status: 'CANCELLED',
      payments: { none: {} },
    },
  });

  return result.count > 0;
}