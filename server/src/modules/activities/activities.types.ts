import { Prisma } from '@prisma/client';

export const activitySelect = {
  id: true,
  type: true,
  content: true,
  leadId: true,
  dealId: true,
  authorId: true,
  createdAt: true,
  author: {
    select: { id: true, name: true, email: true },
  },
} satisfies Prisma.ActivitySelect;

export type ActivityRecord = Prisma.ActivityGetPayload<{ select: typeof activitySelect }>;
