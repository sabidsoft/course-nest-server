import type { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import * as z from 'zod';
import prisma from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  createToken,
  setTokenCookie,
} from '../../utils/authToken.js';
import { sendResponse } from '../../utils/sendResponse.js';

const google = new OAuth2Client();

const googleSchema = z.strictObject({
  credential: z.string().trim().min(1).max(10000),
});

export async function googleLogin(req: Request, res: Response) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientUrl = process.env.CLIENT_URL;

  if (!clientId || !clientUrl) {
    return sendResponse(res, 503, 'Google login is not configured');
  }

  if (req.get('Origin') !== clientUrl.replace(/\/$/, '')) {
    return sendResponse(res, 403, 'Invalid login origin');
  }

  const result = googleSchema.safeParse(req.body);

  if (!req.is('application/json') || !result.success) {
    return sendResponse(res, 400, 'Google credential required');
  }

  let profile;

  try {
    const ticket = await google.verifyIdToken({
      idToken: result.data.credential,
      audience: clientId,
    });

    profile = ticket.getPayload();
  } catch {
    return sendResponse(res, 401, 'Invalid or expired Google credential');
  }

  if (!profile?.sub || !profile.email || !profile.email_verified) {
    return sendResponse(res, 401, 'Verified Google email required');
  }

  const googleId = profile.sub;
  const email = profile.email.trim().toLowerCase();

  try {
    let user = await prisma.user.findUnique({
      where: { googleId },
    });

    if (!user) {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        return sendResponse(
          res,
          409,
          'Please use your existing sign-in method'
        );
      }

      user = await prisma.user.create({
        data: {
          googleId,
          email,
          name: profile.name?.trim().slice(0, 100)
            || email.split('@')[0]
            || 'Student',
          role: 'STUDENT',
        },
      });
    }

    if (user.isBlocked) {
      return sendResponse(res, 403, 'Account is blocked');
    }

    const token = createToken(user.id);

    setTokenCookie(res, token);

    return sendResponse(res, 200, 'Google login successful', {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return sendResponse(res, 409, 'Account already exists');
    }

    return sendResponse(res, 500, 'Google login failed');
  }
}