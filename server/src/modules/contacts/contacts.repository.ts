import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { contactListSelect } from './contacts.types';

export const contactsRepository = {
  findByEmail: (email: string) => prisma.contact.findUnique({ where: { email } }),

  findActiveById: (id: string) =>
    prisma.contact.findFirst({
      where: { id, archivedAt: null },
      select: contactListSelect,
    }),

  findDetailById: (id: string, leadOwnerScope: Prisma.LeadWhereInput, dealOwnerScope: Prisma.DealWhereInput) =>
    prisma.contact.findFirst({
      where: { id, archivedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        companyId: true,
        createdById: true,
        archivedAt: true,
        createdAt: true,
        updatedAt: true,
        company: {
          select: { id: true, name: true, industry: true, website: true, archivedAt: true },
        },
        createdBy: { select: { id: true, name: true, email: true } },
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
    where: Prisma.ContactWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.ContactOrderByWithRelationInput,
  ) {
    const [items, total] = await prisma.$transaction([
      prisma.contact.findMany({
        where,
        skip,
        take,
        orderBy,
        select: contactListSelect,
      }),
      prisma.contact.count({ where }),
    ]);
    return { items, total };
  },

  create: (data: Prisma.ContactUncheckedCreateInput) =>
    prisma.contact.create({ data, select: contactListSelect }),

  update: (id: string, data: Prisma.ContactUncheckedUpdateInput) =>
    prisma.contact.update({ where: { id }, data, select: contactListSelect }),

  archive: (id: string, archivedAt: Date) =>
    prisma.contact.update({
      where: { id },
      data: { archivedAt },
      select: { id: true, archivedAt: true },
    }),
};
