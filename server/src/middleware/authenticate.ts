/// <reference types="cookie-parser" />
import { Request } from 'express';
import { AUTH_COOKIE_NAME } from '../config/constants';
import { usersRepository } from '../modules/users/users.repository';
import { PublicUser } from '../modules/users/users.types';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyToken } from '../utils/jwt';

export type AuthUser = PublicUser;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Verifies the session cookie, then loads the user from the database so that
 * role changes and deactivation apply immediately, not when the token expires.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  if (!token) throw AppError.unauthorized();

  let userId: string;
  try {
    userId = verifyToken(token);
  } catch {
    throw AppError.unauthorized('Invalid or expired session');
  }

  const user = await usersRepository.findPublicById(userId);
  if (!user) throw AppError.unauthorized('Invalid or expired session');
  if (!user.isActive) {
    throw new AppError(403, 'Your account has been deactivated', 'ACCOUNT_DEACTIVATED');
  }

  req.user = user;
  next();
});

/** Use in controllers instead of `req.user!`. */
export function getAuthUser(req: Request): AuthUser {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}