import { Prisma } from '@prisma/client';

export const dealSelect = {
  id: true,
  title: true,
  value: true,
  expectedCloseDate: true,
  stage: true,
  closedAt: true,
  leadId: true,
  companyId: true,
  contactId: true,
  ownerId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: { id: true, name: true, email: true } },
  lead: { select: { id: true, name: true, email: true, status: true } },
  company: { select: { id: true, name: true, archivedAt: true } },
  contact: { select: { id: true, name: true, email: true, archivedAt: true } },
} satisfies Prisma.DealSelect;

export const dealDetailSelect = {
  ...dealSelect,
  stageHistory: {
    orderBy: { changedAt: 'desc' as const },
    select: {
      id: true,
      fromStage: true,
      toStage: true,
      changedAt: true,
      changedBy: { select: { id: true, name: true, email: true } },
    },
  },
} satisfies Prisma.DealSelect;

export type DealRecord = Prisma.DealGetPayload<{ select: typeof dealSelect }>;
export type DealDetailRecord = Prisma.DealGetPayload<{ select: typeof dealDetailSelect }>;
