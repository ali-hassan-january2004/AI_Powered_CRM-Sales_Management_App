import { Prisma } from '@prisma/client';

export const companyListSelect = {
  id: true,
  name: true,
  website: true,
  industry: true,
  createdById: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  _count: {
    select: {
      contacts: { where: { archivedAt: null } },
      leads: { where: { archivedAt: null } },
    },
  },
} satisfies Prisma.CompanySelect;

export type CompanyListItem = Prisma.CompanyGetPayload<{ select: typeof companyListSelect }>;
