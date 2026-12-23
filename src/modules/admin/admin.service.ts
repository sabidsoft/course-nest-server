import prisma from '../../config/prisma.js';
import type { Role } from '../../generated/prisma/enums.js';

export async function listUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isBlocked: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateRole(id: string, role: Role) {
  const result = await prisma.user.updateMany({
    where: { id },
    data: { role },
  });

  return result.count > 0;
}

export async function updateBlock(id: string, isBlocked: boolean) {
  const result = await prisma.user.updateMany({
    where: { id },
    data: { isBlocked },
  });

  return result.count > 0;
}