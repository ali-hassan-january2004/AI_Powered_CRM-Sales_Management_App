import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { getAuthUser } from './authenticate';

/** Route-level guard. Must run after `authenticate`. */
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const user = getAuthUser(req);
      if (!roles.includes(user.role)) throw AppError.forbidden();
      next();
    } catch (err) {
      next(err);
    }
  };
