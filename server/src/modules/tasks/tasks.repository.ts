import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { taskSelect } from './tasks.types';

export const tasksRepository = {
  findById: (id: string) =>
    prisma.task.findUnique({
      where: { id },
      select: taskSelect,
    }),

  async list(
    where: Prisma.TaskWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.TaskOrderByWithRelationInput,
  ) {
    const [items, total] = await prisma.$transaction([
      prisma.task.findMany({
        where,
        skip,
        take,
        orderBy,
        select: taskSelect,
      }),
      prisma.task.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.TaskUncheckedCreateInput) =>
    prisma.task.create({ data, select: taskSelect }),

  update: (id: string, data: Prisma.TaskUncheckedUpdateInput) =>
    prisma.task.update({ where: { id }, data, select: taskSelect }),

  remove: (id: string) =>
    prisma.task.delete({ where: { id }, select: { id: true } }),
};
