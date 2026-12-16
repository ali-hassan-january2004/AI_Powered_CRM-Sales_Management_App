import { Prisma } from '@prisma/client';

export const leadSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  source: true,
  status: true,
  priority: true,
  notes: true,
  companyId: true,
  contactId: true,
  ownerId: true,
  createdById: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: { id: true, name: true, email: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  company: {
    select: { id: true, name: true, industry: true, website: true, archivedAt: true },
  },
  contact: {
    select: { id: true, name: true, email: true, phone: true, archivedAt: true },
  },
} satisfies Prisma.LeadSelect;

export type LeadRecord = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;
