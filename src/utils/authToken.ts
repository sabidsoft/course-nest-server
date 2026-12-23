import jwt from 'jsonwebtoken';
import type { Response } from 'express';

const secret = process.env.JWT_SECRET || '';

if (Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must be at least 32 bytes');
}

export const tokenCookieName = 'coursenest_token';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};

export function createToken(userId: string) {
  return jwt.sign({ sub: userId }, secret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    issuer: 'coursenest',
    audience: 'coursenest-web',
  });
}

export function verifyToken(token: string) {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'coursenest',
      audience: 'coursenest-web',
    });

    if (
      typeof decoded !== 'string' &&
      typeof decoded.sub === 'string'
    ) {
      return decoded.sub;
    }
  } catch {
    return null;
  }

  return null;
}

export function setTokenCookie(res: Response, token: string) {
  res.cookie(tokenCookieName, token, {
    ...cookieOptions,
    maxAge: 60 * 60 * 1000,
  });
}

export function clearTokenCookie(res: Response) {
  res.clearCookie(tokenCookieName, cookieOptions);
}