import { LeadStatus, Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  return { user, agent: await loginAgent(user.email, password) };
}

describe('Qualified lead follow-up automation', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates an owner-assigned follow-up task when a lead becomes qualified', async () => {
    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const lead = await prisma.lead.create({
      data: {
        name: 'Qualified Lead',
        email: 'qualified@example.com',
        ownerId: rep.user.id,
        createdById: rep.user.id,
      },
    });
    const startedAt = Date.now();

    const response = await rep.agent
      .patch(`/api/leads/${lead.id}`)
      .send({ status: LeadStatus.QUALIFIED });

    expect(response.status).toBe(200);
    const task = await prisma.task.findUnique({
      where: { automationKey: `lead-qualified:${lead.id}` },
    });
    expect(task).toMatchObject({
      title: 'Follow up with Qualified Lead',
      description: 'Follow up with this newly qualified lead within 24 hours.',
      assigneeId: rep.user.id,
      leadId: lead.id,
      status: 'PENDING',
    });
    expect(task?.dueDate.getTime()).toBeGreaterThanOrEqual(startedAt + 23 * 60 * 60 * 1000);
    expect(task?.dueDate.getTime()).toBeLessThanOrEqual(Date.now() + 25 * 60 * 60 * 1000);
  });

  it('creates a follow-up when a lead is created qualified and assigns an unowned lead to its creator', async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const response = await admin.agent.post('/api/leads').send({
      name: 'Already Qualified',
      email: 'already-qualified@example.com',
      status: LeadStatus.QUALIFIED,
    });

    expect(response.status).toBe(201);
    const task = await prisma.task.findUnique({
      where: { automationKey: `lead-qualified:${response.body.data.id}` },
    });
    expect(task?.assigneeId).toBe(admin.user.id);
    expect(task?.leadId).toBe(response.body.data.id);
  });

  it('does not create follow-up tasks for leads that are not qualified', async () => {
    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const created = await rep.agent.post('/api/leads').send({
      name: 'Not Qualified',
      email: 'not-qualified@example.com',
    });
    expect(created.status).toBe(201);

    const updated = await rep.agent
      .patch(`/api/leads/${created.body.data.id}`)
      .send({ status: LeadStatus.CONTACTED });
    expect(updated.status).toBe(200);
    expect(
      await prisma.task.count({ where: { automationKey: `lead-qualified:${created.body.data.id}` } }),
    ).toBe(0);
  });
});
