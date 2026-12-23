import type { Request, Response } from 'express';
import { registerSchema, loginSchema } from './auth.validation.js';
import { registerUser, loginUser } from './auth.service.js';
import { sendResponse } from '../../utils/sendResponse.js';
import {
  createToken,
  setTokenCookie,
  clearTokenCookie,
} from '../../utils/authToken.js';

export async function register(req: Request, res: Response) {
  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(
        res,
        400,
        result.error.issues[0]?.message ?? 'Validation failed'
      );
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

export async function login(req: Request, res: Response) {
  try {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid login data');
    }

    const user = await loginUser(result.data);

    if (!user) {
      return sendResponse(res, 401, 'Invalid email or password');
    }

    const token = createToken(user.id);
    setTokenCookie(res, token);

    return sendResponse(res, 200, 'Login successful', user);
  } catch {
    console.error('User login failed');
    return sendResponse(res, 500, 'Internal server error');
  }
}

export function logout(_req: Request, res: Response) {
  clearTokenCookie(res);
  return sendResponse(res, 200, 'Logout successful');
}

export function getMe(_req: Request, res: Response) {
  return sendResponse(res, 200, 'User profile', res.locals.user);
}