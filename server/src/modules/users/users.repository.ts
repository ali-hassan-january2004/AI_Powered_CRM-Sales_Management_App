import { prisma } from '../../lib/prisma';
import { publicUserSelect } from './users.types';

export const usersRepository = {
  findByEmail: (email: string) => prisma.user.findUnique({ where: { email } }),

  findPublicById: (id: string) =>
    prisma.user.findUnique({ where: { id }, select: publicUserSelect }),
};