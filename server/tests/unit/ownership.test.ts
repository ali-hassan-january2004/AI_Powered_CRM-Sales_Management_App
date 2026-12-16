import { Role } from '@prisma/client';
import { AppError } from '../../src/utils/AppError';
import { assertCanAccess, assigneeScope, ownerScope } from '../../src/utils/ownership';

const admin = { id: 'admin-1', role: Role.ADMIN };
const rep = { id: 'rep-1', role: Role.SALES_REP };

const errorOf = (fn: () => void) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error as AppError;
  }
};

describe('ownerScope / assigneeScope', () => {
  it('does not restrict an admin', () => {
    expect(ownerScope(admin)).toEqual({});
    expect(assigneeScope(admin)).toEqual({});
  });

  it('restricts a rep to their own records', () => {
    expect(ownerScope(rep)).toEqual({ ownerId: 'rep-1' });
    expect(assigneeScope(rep)).toEqual({ assigneeId: 'rep-1' });
  });
});

describe('assertCanAccess', () => {
  it('lets an admin access any record, including unassigned ones', () => {
    expect(errorOf(() => assertCanAccess(admin, 'rep-2'))).toBeNull();
    expect(errorOf(() => assertCanAccess(admin, null))).toBeNull();
  });

  it('lets a rep access their own record', () => {
    expect(errorOf(() => assertCanAccess(rep, 'rep-1'))).toBeNull();
  });

  it("blocks a rep from another rep's record with 403", () => {
    const error = errorOf(() => assertCanAccess(rep, 'rep-2'));
    expect(error?.statusCode).toBe(403);
    expect(error?.code).toBe('FORBIDDEN');
  });

  it('blocks a rep from unassigned records', () => {
    expect(errorOf(() => assertCanAccess(rep, null))?.statusCode).toBe(403);
    expect(errorOf(() => assertCanAccess(rep, undefined))?.statusCode).toBe(403);
  });
});
