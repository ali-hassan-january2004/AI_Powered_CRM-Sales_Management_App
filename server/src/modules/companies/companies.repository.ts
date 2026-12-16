import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { companyListSelect } from './companies.types';

export const companiesRepository = {
  findActiveById: (id: string) =>
    prisma.company.findFirst({
      where: { id, archivedAt: null },
      select: companyListSelect,
    }),

  findDetailById: (id: string, leadOwnerScope: Prisma.LeadWhereInput, dealOwnerScope: Prisma.DealWhereInput) =>
    prisma.company.findFirst({
      where: { id, archivedAt: null },
      select: {
        id: true,
        name: true,
        website: true,
        industry: true,
        createdById: true,
        archivedAt: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { id: true, name: true, email: true } },
        contacts: {
          where: { archivedAt: null },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, email: true, phone: true, createdById: true },
        },
        leads: {
          where: { archivedAt: null, ...leadOwnerScope },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            priority: true,
            owner: { select: { id: true, name: true } },
          },
        },
        deals: {
          where: { archivedAt: null, ...dealOwnerScope },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            value: true,
            stage: true,
            owner: { select: { id: true, name: true } },
          },
        },
      },
    }),

  async list(
    where: Prisma.CompanyWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.CompanyOrderByWithRelationInput,
  ) {
    const [items, total] = await prisma.$transaction([
      prisma.company.findMany({
        where,
        skip,
        take,
        orderBy,
        select: companyListSelect,
      }),
      prisma.company.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.CompanyUncheckedCreateInput) =>
    prisma.company.create({ data, select: companyListSelect }),

  update: (id: string, data: Prisma.CompanyUncheckedUpdateInput) =>
    prisma.company.update({ where: { id }, data, select: companyListSelect }),

  archive: (id: string, archivedAt: Date) =>
    prisma.company.update({
      where: { id },
      data: { archivedAt },
      select: { id: true, archivedAt: true },
    }),
};
