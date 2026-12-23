import type { Request, Response, NextFunction } from 'express';
import type { Role } from '../generated/prisma/enums.js';
import prisma from '../config/prisma.js';
import { tokenCookieName, verifyToken } from '../utils/authToken.js';
import { sendResponse } from '../utils/sendResponse.js';

export async function verifyAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.[tokenCookieName];

  if (typeof token !== 'string') {
    return sendResponse(res, 401, 'Please log in');
  }

  const userId = verifyToken(token);

  if (!userId) {
    return sendResponse(res, 401, 'Invalid or expired token');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
      },
    });

    if (!user || user.isBlocked) {
      return sendResponse(res, 401, 'Account is unavailable');
    }

    res.locals.user = user;
    next();
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export function allowRoles(...roles: Role[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.user;

    if (!user || !roles.includes(user.role)) {
      return sendResponse(res, 403, 'Access denied');
    }

    next();
  };
}