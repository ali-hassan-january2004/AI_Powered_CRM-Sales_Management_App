import { LeadStatus } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { ensureQualifiedLeadFollowup } from '../../src/modules/automation/qualifiedLead.automation';
import { createUser, resetDb } from '../helpers/db';

describe('Qualified lead automation idempotency', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates only one follow-up task when the same qualification event is processed twice', async () => {
    const { user } = await createUser({ email: 'rep@test.local' });
    const lead = await prisma.lead.create({
      data: {
        name: 'Retry Lead',
        email: 'retry@example.com',
        status: LeadStatus.QUALIFIED,
        ownerId: user.id,
        createdById: user.id,
      },
    });
    const event = {
      id: lead.id,
      name: lead.name,
      status: lead.status,
      ownerId: lead.ownerId,
    };

    await Promise.all([
      ensureQualifiedLeadFollowup(event, user.id),
      ensureQualifiedLeadFollowup(event, user.id),
    ]);

    const tasks = await prisma.task.findMany({
      where: { automationKey: `lead-qualified:${lead.id}` },
    });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].leadId).toBe(lead.id);
  });
});
