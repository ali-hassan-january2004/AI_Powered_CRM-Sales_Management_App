import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { hashPassword } from '../../utils/password';
import { createUserSchema } from './users.schemas';
import { publicUserSelect } from './users.types';

export const bootstrapAdminSchema = createUserSchema.extend({
  password: z
    .string()
    .min(16, 'Bootstrap admin password must be at least 16 characters')
    .max(72, 'Password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

export type BootstrapAdminInput = z.infer<typeof bootstrapAdminSchema>;

/** Creates the first administrator only; refuses to run once any admin exists. */
export async function bootstrapInitialAdmin(input: BootstrapAdminInput) {
  const parsed = bootstrapAdminSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid bootstrap admin input: ${details.join('; ')}`);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  return prisma.$transaction(
    async (tx) => {
      const existingAdminCount = await tx.user.count({ where: { role: Role.ADMIN } });
      if (existingAdminCount > 0) {
        throw new Error('Admin bootstrap is disabled because an administrator already exists.');
      }

      return tx.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash,
          role: Role.ADMIN,
        },
        select: publicUserSelect,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
