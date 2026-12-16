import { randomUUID } from 'crypto';
import { ActivityType, Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

describe('Activities & Notes API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and validates links and payloads', async () => {
    expect((await request(app).get('/api/activities')).status).toBe(401);

    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const lead = await prisma.lead.create({
      data: { name: 'Lead 1', email: 'lead1@example.com', ownerId: rep.user.id, createdById: rep.user.id },
    });

    // Missing leadId/dealId
    expect(
      (await rep.agent.post('/api/activities').send({ type: ActivityType.NOTE, content: 'Hello' }))
        .status,
    ).toBe(400);

    // Empty content
    expect(
      (await rep.agent.post('/api/activities').send({ type: ActivityType.NOTE, content: '   ', leadId: lead.id }))
        .status,
    ).toBe(400);

    // Non-existent leadId
    expect(
      (
        await rep.agent
          .post('/api/activities')
          .send({ type: ActivityType.NOTE, content: 'Hello', leadId: randomUUID() })
      ).status,
    ).toBe(400);
  });

  it("blocks a rep from reading or adding notes to another rep's lead or deal", async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const repA = await createActor(Role.SALES_REP, 'repa@test.local');
    const repB = await createActor(Role.SALES_REP, 'repb@test.local');

    const company = await prisma.company.create({
      data: { name: 'Co', createdById: admin.user.id },
    });
    const leadB = await prisma.lead.create({
      data: { name: 'Lead B', email: 'b@example.com', ownerId: repB.user.id, createdById: admin.user.id },
    });
    const dealB = await prisma.deal.create({
      data: {
        title: 'Deal B',
        value: 5000,
        leadId: leadB.id,
        companyId: company.id,
        ownerId: repB.user.id,
      },
    });

    const leadNote = await repB.agent.post('/api/activities').send({
      type: ActivityType.NOTE,
      content: 'Discussed pricing.',
      leadId: leadB.id,
    });
    expect(leadNote.status).toBe(201);

    const dealCall = await repB.agent.post('/api/activities').send({
      type: ActivityType.CALL,
      content: 'Follow-up call scheduled.',
      dealId: dealB.id,
    });
    expect(dealCall.status).toBe(201);

    // Rep A blocked on Rep B's lead and deal
    expect((await repA.agent.get(`/api/activities?leadId=${leadB.id}`)).status).toBe(403);
    expect((await repA.agent.get(`/api/activities?dealId=${dealB.id}`)).status).toBe(403);
    expect(
      (
        await repA.agent
          .post('/api/activities')
          .send({ content: 'Sneaky note', leadId: leadB.id })
      ).status,
    ).toBe(403);
    expect(
      (
        await repA.agent
          .post('/api/activities')
          .send({ content: 'Sneaky note', dealId: dealB.id })
      ).status,
    ).toBe(403);
    expect((await repA.agent.delete(`/api/activities/${leadNote.body.data.id}`)).status).toBe(403);

    // Rep A unfiltered list hides Rep B's activities
    expect((await repA.agent.get('/api/activities')).body.data).toHaveLength(0);

    // Rep B and Admin see the activities
    expect((await repB.agent.get(`/api/activities?leadId=${leadB.id}`)).body.data).toHaveLength(1);
    expect((await admin.agent.get(`/api/activities?dealId=${dealB.id}`)).body.data).toHaveLength(1);

    // Author can delete their own activity
    expect((await repB.agent.delete(`/api/activities/${leadNote.body.data.id}`)).status).toBe(200);
    expect((await repB.agent.get(`/api/activities?leadId=${leadB.id}`)).body.data).toHaveLength(0);
  });
});
