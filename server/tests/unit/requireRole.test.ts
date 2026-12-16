import { Role } from '@prisma/client';
import { Request, Response } from 'express';
import { requireRole } from '../../src/middleware/requireRole';
import { AppError } from '../../src/utils/AppError';

const run = (user: unknown) => {
  const next = jest.fn();
  requireRole(Role.ADMIN)({ user } as unknown as Request, {} as Response, next);
  return next;
};

describe('requireRole', () => {
  it('allows a permitted role', () => {
    const next = run({ id: '1', role: Role.ADMIN });
    expect(next).toHaveBeenCalledWith();
  });

  it('blocks a role that is not permitted with 403', () => {
    const next = run({ id: '2', role: Role.SALES_REP });
    const error = next.mock.calls[0][0] as AppError;
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(403);
  });

  it('returns 401 when there is no authenticated user', () => {
    const next = run(undefined);
    const error = next.mock.calls[0][0] as AppError;
    expect(error.statusCode).toBe(401);
  });
});
