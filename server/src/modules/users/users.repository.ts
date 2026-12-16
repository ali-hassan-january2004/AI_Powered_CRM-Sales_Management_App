import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { publicUserSelect } from './users.types';

export const usersRepository = {
  findByEmail: (email: string) => prisma.user.findUnique({ where: { email } }),

  findPublicById: (id: string) =>
    prisma.user.findUnique({ where: { id }, select: publicUserSelect }),

  async list(where: Prisma.UserWhereInput, skip: number, take: number) {
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: publicUserSelect,
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.UserCreateInput) => prisma.user.create({ data, select: publicUserSelect }),

  update: (id: string, data: Prisma.UserUpdateInput) =>
    prisma.user.update({ where: { id }, data, select: publicUserSelect }),
};
