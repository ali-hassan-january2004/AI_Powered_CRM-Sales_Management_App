import { LeadStatus, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

type AutomationDb = Pick<Prisma.TransactionClient, 'task' | 'user'>;

interface QualifiedLead {
  id: string;
  name: string;
  status: LeadStatus;
  ownerId: string | null;
}

const FOLLOW_UP_DELAY_MS = 24 * 60 * 60 * 1000;

export async function ensureQualifiedLeadFollowup(
  lead: QualifiedLead,
  triggeredByUserId: string,
  db: AutomationDb = prisma,
) {
  if (lead.status !== LeadStatus.QUALIFIED) return null;

  const owner = lead.ownerId
    ? await db.user.findUnique({
        where: { id: lead.ownerId },
        select: { isActive: true },
      })
    : null;
  const assigneeId = owner?.isActive && lead.ownerId ? lead.ownerId : triggeredByUserId;
  const automationKey = `lead-qualified:${lead.id}`;

  return db.task.upsert({
    where: { automationKey },
    create: {
      title: `Follow up with ${lead.name}`,
      description: 'Follow up with this newly qualified lead within 24 hours.',
      dueDate: new Date(Date.now() + FOLLOW_UP_DELAY_MS),
      automationKey,
      assigneeId,
      leadId: lead.id,
    },
    update: {},
  });
}
