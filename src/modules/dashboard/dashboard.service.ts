import prisma from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';

const confirmed: Prisma.EnrollmentWhereInput = {
  status: { in: ['PAID', 'COMPLETED'] },
};

// Bangladesh time is UTC+6. Use UTC methods so the server timezone cannot change the chart.
const offset = 6 * 60 * 60 * 1000;

function chartPeriod() {
  const now = new Date(Date.now() + offset);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const chart = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date(Date.UTC(year, month - i, 1));
    chart.push({ month: date.toISOString().slice(0, 7), value: 0 });
  }

  const start = new Date(Date.UTC(year, month - 5, 1) - offset);
  return { chart, start };
}

function addToChart(
  chart: { month: string; value: number }[],
  date: Date,
  value: number
) {
  const month = new Date(date.getTime() + offset).toISOString().slice(0, 7);
  const point = chart.find((item) => item.month === month);
  if (point) point.value += value;
}

export async function studentStats(studentId: string) {
  const { chart, start } = chartPeriod();
  const [activeCourses, completedCourses, spent, enrollments, recent] = await Promise.all([
    prisma.enrollment.count({ where: { studentId, status: 'PAID' } }),
    prisma.enrollment.count({ where: { studentId, status: 'COMPLETED' } }),
    prisma.payment.aggregate({
      where: { status: 'PAID', enrollment: { studentId } },
      _sum: { amount: true },
    }),
    prisma.enrollment.findMany({
      where: { studentId, ...confirmed, createdAt: { gte: start } },
      select: { createdAt: true },
    }),
    prisma.enrollment.findMany({
      where: { studentId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      select: {
        id: true, status: true, amount: true, createdAt: true,
        course: { select: { id: true, title: true } },
      },
    }),
  ]);

  for (const row of enrollments) addToChart(chart, row.createdAt, 1);

  return {
    stats: {
      totalEnrollments: activeCourses + completedCourses,
      activeCourses,
      completedCourses,
      totalSpent: spent._sum.amount ?? 0,
    },
    chart,
    recent,
  };
}

async function revenue(where: Prisma.PaymentWhereInput) {
  const { chart, start } = chartPeriod();
  const paid = { ...where, status: 'PAID' as const };

  const [total, payments] = await Promise.all([
    prisma.payment.aggregate({ where: paid, _sum: { amount: true } }),
    prisma.payment.findMany({
      where: { ...paid, updatedAt: { gte: start } },
      select: { updatedAt: true, amount: true },
    }),
  ]);

  for (const row of payments) addToChart(chart, row.updatedAt, row.amount);
  return { totalRevenue: total._sum.amount ?? 0, chart };
}

export async function instructorStats(instructorId: string) {
  const where = { ...confirmed, course: { instructorId } };

  const [totalCourses, totalEnrollments, uniqueStudents, sales, recent] = await Promise.all([
    prisma.course.count({ where: { instructorId } }),
    prisma.enrollment.count({ where }),
    prisma.user.count({ where: { enrollments: { some: where } } }),
    revenue({ enrollment: { course: { instructorId } } }),
    prisma.enrollment.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      select: {
        id: true, status: true, createdAt: true,
        course: { select: { id: true, title: true } },
        student: { select: { id: true, name: true } },
      },
    }),
  ]);

  return {
    stats: { totalCourses, totalEnrollments, uniqueStudents, totalRevenue: sales.totalRevenue },
    chart: sales.chart,
    recent,
  };
}

export async function adminStats() {
  const [totalUsers, totalCourses, totalEnrollments, sales, recent] = await Promise.all([
    prisma.user.count(),
    prisma.course.count(),
    prisma.enrollment.count({ where: confirmed }),
    revenue({}),
    prisma.payment.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      select: {
        id: true, amount: true, currency: true, status: true, createdAt: true,
        enrollment: {
          select: {
            course: { select: { title: true } },
            student: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  return {
    stats: { totalUsers, totalCourses, totalEnrollments, totalRevenue: sales.totalRevenue },
    chart: sales.chart,
    recent,
  };
}
