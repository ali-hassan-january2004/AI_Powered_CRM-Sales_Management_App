import { Prisma } from '@prisma/client';

export const contactListSelect = {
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
    select: { id: true, name: true, industry: true, archivedAt: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  _count: {
    select: {
      leads: { where: { archivedAt: null } },
    },
  },
} satisfies Prisma.ContactSelect;

export type ContactListItem = Prisma.ContactGetPayload<{ select: typeof contactListSelect }>;
