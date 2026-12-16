import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { activitySelect } from './activities.types';

export const activitiesRepository = {
  findById: (id: string) =>
    prisma.activity.findUnique({
      where: { id },
      select: activitySelect,
    }),

  async list(where: Prisma.ActivityWhereInput, skip: number, take: number) {
    const [items, total] = await prisma.$transaction([
      prisma.activity.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: activitySelect,
      }),
      prisma.activity.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.ActivityUncheckedCreateInput) =>
    prisma.activity.create({ data, select: activitySelect }),

  remove: (id: string) =>
    prisma.activity.delete({ where: { id }, select: { id: true } }),
};
