import { randomUUID } from 'crypto';
import { Role, TaskStatus } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

describe('Tasks API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and enforces assignee ownership', async () => {
    expect((await request(app).get('/api/tasks')).status).toBe(401);

    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const repA = await createActor(Role.SALES_REP, 'repa@test.local');
    const repB = await createActor(Role.SALES_REP, 'repb@test.local');

    const leadB = await prisma.lead.create({
      data: {
        name: 'Lead B',
        email: 'leadb@example.com',
        ownerId: repB.user.id,
        createdById: admin.user.id,
      },
    });

    // Rep A cannot attach task to Rep B's lead or assign to Rep B
    expect(
      (
        await repA.agent.post('/api/tasks').send({
          title: 'Unauthorized link',
          dueDate: daysFromNow(2).toISOString(),
          leadId: leadB.id,
        })
      ).status,
    ).toBe(403);

    const taskBRes = await repB.agent.post('/api/tasks').send({
      title: 'Rep B follow up',
      dueDate: daysFromNow(2).toISOString(),
      leadId: leadB.id,
    });
    expect(taskBRes.status).toBe(201);
    const taskId = taskBRes.body.data.id;

    expect((await repA.agent.get(`/api/tasks/${taskId}`)).status).toBe(403);
    expect((await repA.agent.patch(`/api/tasks/${taskId}`).send({ title: 'Edit' })).status).toBe(403);
    expect(
      (await repA.agent.patch(`/api/tasks/${taskId}/status`).send({ status: TaskStatus.COMPLETED }))
        .status,
    ).toBe(403);
    expect((await repA.agent.delete(`/api/tasks/${taskId}`)).status).toBe(403);
    expect((await repA.agent.get('/api/tasks')).body.data).toHaveLength(0);
    expect((await admin.agent.get(`/api/tasks/${taskId}`)).status).toBe(200);
  });

  it('validates linked records, bad IDs, and status completion timestamps', async () => {
    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const lead = await prisma.lead.create({
      data: { name: 'Lead 1', email: 'lead1@example.com', ownerId: rep.user.id, createdById: rep.user.id },
    });

    // Missing lead/contact/deal
    expect(
      (
        await rep.agent.post('/api/tasks').send({
          title: 'Unlinked task',
          dueDate: daysFromNow(1).toISOString(),
        })
      ).status,
    ).toBe(400);

    const created = await rep.agent.post('/api/tasks').send({
      title: 'Call lead',
      dueDate: daysFromNow(1).toISOString(),
      leadId: lead.id,
    });
    expect(created.status).toBe(201);
    const taskId = created.body.data.id;
    expect(created.body.data.completedAt).toBeNull();

    // Cannot strip the only link
    expect((await rep.agent.patch(`/api/tasks/${taskId}`).send({ leadId: null })).status).toBe(400);

    // Completing sets completedAt, reopening clears it
    const completed = await rep.agent
      .patch(`/api/tasks/${taskId}/status`)
      .send({ status: TaskStatus.COMPLETED });
    expect(completed.status).toBe(200);
    expect(completed.body.data.completedAt).toBeTruthy();

    const reopened = await rep.agent
      .patch(`/api/tasks/${taskId}/status`)
      .send({ status: TaskStatus.PENDING });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.completedAt).toBeNull();

    expect((await rep.agent.get('/api/tasks/not-a-uuid')).status).toBe(400);
    expect((await rep.agent.get(`/api/tasks/${randomUUID()}`)).status).toBe(404);

    expect((await rep.agent.delete(`/api/tasks/${taskId}`)).status).toBe(200);
    expect((await rep.agent.get(`/api/tasks/${taskId}`)).status).toBe(404);
  });

  it('computes overdue and upcoming task queries accurately', async () => {
    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const lead = await prisma.lead.create({
      data: { name: 'Lead 1', email: 'lead1@example.com', ownerId: rep.user.id, createdById: rep.user.id },
    });

    await prisma.task.createMany({
      data: [
        {
          title: 'Overdue pending',
          dueDate: daysFromNow(-2),
          status: TaskStatus.PENDING,
          assigneeId: rep.user.id,
          leadId: lead.id,
        },
        {
          title: 'Upcoming pending',
          dueDate: daysFromNow(3),
          status: TaskStatus.PENDING,
          assigneeId: rep.user.id,
          leadId: lead.id,
        },
        {
          title: 'Past completed',
          dueDate: daysFromNow(-5),
          status: TaskStatus.COMPLETED,
          completedAt: daysFromNow(-4),
          assigneeId: rep.user.id,
          leadId: lead.id,
        },
        {
          title: 'Past cancelled',
          dueDate: daysFromNow(-1),
          status: TaskStatus.CANCELLED,
          assigneeId: rep.user.id,
          leadId: lead.id,
        },
      ],
    });

    const overdueRes = await rep.agent.get('/api/tasks/overdue');
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.map((t: { title: string }) => t.title)).toEqual(['Overdue pending']);

    const upcomingRes = await rep.agent.get('/api/tasks/upcoming');
    expect(upcomingRes.status).toBe(200);
    expect(upcomingRes.body.data.map((t: { title: string }) => t.title)).toEqual(['Upcoming pending']);

    const viaViewQuery = await rep.agent.get('/api/tasks?view=overdue');
    expect(viaViewQuery.body.data.map((t: { title: string }) => t.title)).toEqual([
      'Overdue pending',
    ]);
  });
});
