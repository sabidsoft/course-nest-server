import type { Request, Response } from 'express';
import {
  userIdSchema,
  roleSchema,
  blockSchema,
} from './admin.validation.js';

import {
  listUsers,
  updateRole,
  updateBlock,
} from './admin.service.js';

import { sendResponse } from '../../utils/sendResponse.js';

export async function getUsers(_req: Request, res: Response) {
  try {
    const users = await listUsers();
    return sendResponse(res, 200, 'Users retrieved', users);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function changeRole(req: Request, res: Response) {
  try {
    const id = userIdSchema.safeParse(req.params.id);
    const result = roleSchema.safeParse(req.body);

    if (!id.success || !result.success) {
      return sendResponse(res, 400, 'Invalid user ID or role');
    }

    if (id.data === res.locals.user.id) {
      return sendResponse(res, 400, 'Cannot change your own role');
    }

    const updated = await updateRole(id.data, result.data.role);

    if (!updated) {
      return sendResponse(res, 404, 'User not found');
    }

    return sendResponse(res, 200, 'User role updated');
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}

export async function changeBlock(req: Request, res: Response) {
  try {
    const id = userIdSchema.safeParse(req.params.id);
    const result = blockSchema.safeParse(req.body);

    if (!id.success || !result.success) {
      return sendResponse(res, 400, 'Invalid user ID or block status');
    }

    if (id.data === res.locals.user.id) {
      return sendResponse(res, 400, 'Cannot block your own account');
    }

    const updated = await updateBlock(id.data, result.data.isBlocked);

    if (!updated) {
      return sendResponse(res, 404, 'User not found');
    }

    return sendResponse(
      res,
      200,
      result.data.isBlocked ? 'User blocked' : 'User unblocked'
    );
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}