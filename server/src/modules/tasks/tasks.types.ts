import { Prisma } from '@prisma/client';

export const taskSelect = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  status: true,
  completedAt: true,
  automationKey: true,
  assigneeId: true,
  leadId: true,
  contactId: true,
  dealId: true,
  createdAt: true,
  updatedAt: true,
  assignee: { select: { id: true, name: true, email: true } },
  lead: { select: { id: true, name: true, email: true } },
  contact: { select: { id: true, name: true, email: true } },
  deal: { select: { id: true, title: true, stage: true } },
} satisfies Prisma.TaskSelect;

export type TaskRecord = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;
