import type { Request, Response } from 'express';
import { registerSchema } from './auth.validation.js';
import { registerUser } from './auth.service.js';
import { sendResponse } from '../../utils/sendResponse.js';

export async function register(req: Request, res: Response) {
  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, result.error.issues[0]?.message ?? 'Validation failed');
    }

    const user = await registerUser(result.data);

    if (!user) {
      return sendResponse(res, 409, 'Email is already registered');
    }

    return sendResponse(res, 201, 'Registration successful', user);
  } catch {
    console.error('User registration failed');
    return sendResponse(res, 500, 'Internal server error');
  }
}