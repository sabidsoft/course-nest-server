import type { Request, Response } from 'express';
import { sendResponse } from '../../utils/sendResponse.js';
import { studentStats, instructorStats, adminStats } from './dashboard.service.js';

export async function getStats(_req: Request, res: Response) {
  const { id, role } = res.locals.user;
  res.set('Cache-Control', 'private, no-store');

  try {
    let data;

    if (role === 'STUDENT') {
      data = await studentStats(id);
    } else if (role === 'INSTRUCTOR') {
      data = await instructorStats(id);
    } else if (role === 'ADMIN') {
      data = await adminStats();
    } else {
      return sendResponse(res, 403, 'Access denied');
    }

    return sendResponse(res, 200, 'Dashboard statistics retrieved', { role, ...data });
  } catch {
    return sendResponse(res, 500, 'Unable to load dashboard statistics');
  }
}
