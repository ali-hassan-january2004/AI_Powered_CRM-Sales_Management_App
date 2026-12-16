import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { leadSelect } from './leads.types';

export const leadsRepository = {
  findActiveById: (id: string) =>
    prisma.lead.findFirst({
      where: { id, archivedAt: null },
      select: leadSelect,
    }),

  async list(
    where: Prisma.LeadWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.LeadOrderByWithRelationInput,
  ) {
    const [items, total] = await prisma.$transaction([
      prisma.lead.findMany({
        where,
        skip,
        take,
        orderBy,
        select: leadSelect,
      }),
      prisma.lead.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.LeadUncheckedCreateInput) =>
    prisma.lead.create({ data, select: leadSelect }),

  update: (id: string, data: Prisma.LeadUncheckedUpdateInput) =>
    prisma.lead.update({ where: { id }, data, select: leadSelect }),

  archive: (id: string, archivedAt: Date) =>
    prisma.lead.update({
      where: { id },
      data: { archivedAt },
      select: { id: true, archivedAt: true },
    }),
};
