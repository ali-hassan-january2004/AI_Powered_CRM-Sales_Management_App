import { DealStage, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { dealDetailSelect, dealSelect } from './deals.types';

export const dealsRepository = {
  findActiveById: (id: string) =>
    prisma.deal.findFirst({
      where: { id, archivedAt: null },
      select: dealSelect,
    }),

  findDetailById: (id: string) =>
    prisma.deal.findFirst({
      where: { id, archivedAt: null },
      select: dealDetailSelect,
    }),

  async list(
    where: Prisma.DealWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.DealOrderByWithRelationInput,
  ) {
    const [items, total] = await prisma.$transaction([
      prisma.deal.findMany({
        where,
        skip,
        take,
        orderBy,
        select: dealSelect,
      }),
      prisma.deal.count({ where }),
    ]);
    return { items, total };
  },

  createWithHistory: (data: Prisma.DealUncheckedCreateInput, changedById: string) =>
    prisma.$transaction(async (tx) => {
      const deal = await tx.deal.create({
        data,
        select: dealDetailSelect,
      });

      await tx.dealStageHistory.create({
        data: {
          dealId: deal.id,
          fromStage: null,
          toStage: deal.stage,
          changedById,
        },
      });

      return tx.deal.findUniqueOrThrow({
        where: { id: deal.id },
        select: dealDetailSelect,
      });
    }),

  updateWithStageHistory: (
    id: string,
    data: Prisma.DealUncheckedUpdateInput,
    stageChange?: { fromStage: DealStage; toStage: DealStage; changedById: string },
  ) =>
    prisma.$transaction(async (tx) => {
      await tx.deal.update({
        where: { id },
        data,
      });

      if (stageChange) {
        await tx.dealStageHistory.create({
          data: {
            dealId: id,
            fromStage: stageChange.fromStage,
            toStage: stageChange.toStage,
            changedById: stageChange.changedById,
          },
        });
      }

      return tx.deal.findUniqueOrThrow({
        where: { id },
        select: dealDetailSelect,
      });
    }),

  archive: (id: string, archivedAt: Date) =>
    prisma.deal.update({
      where: { id },
      data: { archivedAt },
      select: { id: true, archivedAt: true },
    }),
};
