import { Role } from '@prisma/client';
import { AppError } from './AppError';

interface Actor {
  id: string;
  role: Role;
}

export const isAdmin = (user: Pick<Actor, 'role'>) => user.role === Role.ADMIN;

/**
 * Prisma `where` fragment for lists. Admin sees everything, a rep only records they own.
 * Spread it into every list/count query for leads and deals so no endpoint can forget the rule.
 */
export const ownerScope = (user: Actor) => (isAdmin(user) ? {} : { ownerId: user.id });

/** Same idea for tasks, which use `assigneeId`. */
export const assigneeScope = (user: Actor) => (isAdmin(user) ? {} : { assigneeId: user.id });

/**
 * Single-record check. Call it after loading a record and before returning or changing it.
 * Unassigned records (null owner) are visible to admins only.
 */
export function assertCanAccess(user: Actor, ownerId: string | null | undefined) {
  if (isAdmin(user)) return;
  if (!ownerId || ownerId !== user.id) {
    throw AppError.forbidden('You do not have access to this record');
  }
}
