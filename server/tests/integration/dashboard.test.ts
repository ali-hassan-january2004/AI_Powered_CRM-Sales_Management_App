import { DealStage, LeadSource, LeadStatus, Priority, Role, TaskStatus } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const isoDateOnly = (date: Date) => date.toISOString().slice(0, 10);

async function createActor(role: Role, name: string, email: string) {
  const { user, password } = await createUser({ name, email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

describe('Dashboard API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and invalid date range queries', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);

    const admin = await createActor(Role.ADMIN, 'Admin', 'admin@test.local');
    expect((await admin.agent.get('/api/dashboard?from=not-a-date')).status).toBe(400);
    expect((await admin.agent.get('/api/dashboard?from=2026-02-30')).status).toBe(400);
    expect(
      (await admin.agent.get('/api/dashboard?from=2026-12-20&to=2026-12-10')).status,
    ).toBe(400);
  });

  it('computes accurate metrics against known data, excludes archived records, filters won value by closedAt, and scopes by role', async () => {
    const admin = await createActor(Role.ADMIN, 'Admin User', 'admin@crm.test');
    const sara = await createActor(Role.SALES_REP, 'Sara Khan', 'sara.khan@crm.test');
    const ali = await createActor(Role.SALES_REP, 'Ali Raza', 'ali.raza@crm.test');
    await createUser({
      name: 'Maya Ahmed',
      email: 'maya.ahmed@crm.test',
      role: Role.SALES_REP,
      isActive: false,
    });

    const company = await prisma.company.create({
      data: { name: 'Acme Traders', createdById: admin.user.id },
    });

    // Leads: 3 for Sara, 2 for Ali, 1 unassigned, 1 archived (ignored)
    const [saraLead1, saraLead2, aliLead1] = await Promise.all([
      prisma.lead.create({
        data: {
          name: 'Lead S1',
          email: 's1@example.com',
          status: LeadStatus.QUALIFIED,
          source: LeadSource.WEBSITE,
          priority: Priority.HIGH,
          ownerId: sara.user.id,
          createdById: admin.user.id,
        },
      }),
      prisma.lead.create({
        data: {
          name: 'Lead S2',
          email: 's2@example.com',
          status: LeadStatus.CONVERTED,
          ownerId: sara.user.id,
          createdById: admin.user.id,
        },
      }),
      prisma.lead.create({
        data: {
          name: 'Lead A1',
          email: 'a1@example.com',
          status: LeadStatus.CONTACTED,
          ownerId: ali.user.id,
          createdById: admin.user.id,
        },
      }),
    ]);

    await prisma.lead.createMany({
      data: [
        {
          name: 'Lead S3',
          email: 's3@example.com',
          status: LeadStatus.NEW,
          ownerId: sara.user.id,
          createdById: admin.user.id,
        },
        {
          name: 'Lead A2',
          email: 'a2@example.com',
          status: LeadStatus.LOST,
          ownerId: ali.user.id,
          createdById: admin.user.id,
        },
        {
          name: 'Unassigned Lead',
          email: 'u@example.com',
          status: LeadStatus.NEW,
          ownerId: null,
          createdById: admin.user.id,
        },
        {
          name: 'Archived Lead',
          email: 'arch@example.com',
          status: LeadStatus.NEW,
          ownerId: sara.user.id,
          createdById: admin.user.id,
          archivedAt: new Date(),
        },
      ],
    });

    // Deals:
    // - Sara open: 18000
    // - Sara won 5 days ago: 25000
    // - Sara won 20 days ago: 7000
    // - Ali open: 9500
    // - Ali lost 10 days ago: 4000
    // - Archived won deal (ignored): 99999
    await prisma.deal.createMany({
      data: [
        {
          title: 'Initech ERP',
          value: 18000,
          stage: DealStage.PROPOSAL,
          leadId: saraLead1.id,
          companyId: company.id,
          ownerId: sara.user.id,
        },
        {
          title: 'Umbrella Fleet',
          value: 25000,
          stage: DealStage.WON,
          closedAt: daysFromNow(-5),
          leadId: saraLead2.id,
          companyId: company.id,
          ownerId: sara.user.id,
        },
        {
          title: 'Globex Add-on',
          value: 7000,
          stage: DealStage.WON,
          closedAt: daysFromNow(-20),
          leadId: saraLead1.id,
          companyId: company.id,
          ownerId: sara.user.id,
        },
        {
          title: 'Warehouse Pilot',
          value: 9500,
          stage: DealStage.IN_DISCUSSION,
          leadId: aliLead1.id,
          companyId: company.id,
          ownerId: ali.user.id,
        },
        {
          title: 'Training Pack',
          value: 4000,
          stage: DealStage.LOST,
          closedAt: daysFromNow(-10),
          leadId: aliLead1.id,
          companyId: company.id,
          ownerId: ali.user.id,
        },
        {
          title: 'Archived Won Deal',
          value: 99999,
          stage: DealStage.WON,
          closedAt: daysFromNow(-1),
          leadId: saraLead1.id,
          companyId: company.id,
          ownerId: sara.user.id,
          archivedAt: new Date(),
        },
      ],
    });

    // Tasks: Sara (1 overdue, 1 upcoming), Ali (1 overdue, 1 completed)
    await prisma.task.createMany({
      data: [
        {
          title: 'Sara overdue',
          dueDate: daysFromNow(-2),
          status: TaskStatus.PENDING,
          assigneeId: sara.user.id,
          leadId: saraLead1.id,
        },
        {
          title: 'Sara upcoming',
          dueDate: daysFromNow(3),
          status: TaskStatus.PENDING,
          assigneeId: sara.user.id,
          leadId: saraLead2.id,
        },
        {
          title: 'Ali overdue',
          dueDate: daysFromNow(-1),
          status: TaskStatus.PENDING,
          assigneeId: ali.user.id,
          leadId: aliLead1.id,
        },
        {
          title: 'Ali completed',
          dueDate: daysFromNow(-3),
          status: TaskStatus.COMPLETED,
          completedAt: daysFromNow(-3),
          assigneeId: ali.user.id,
          leadId: aliLead1.id,
        },
      ],
    });

    // 1. Admin all-time view
    const adminRes = await admin.agent.get('/api/dashboard');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.leads).toEqual({
      total: 6,
      unassigned: 1,
      byStatus: {
        NEW: 2,
        CONTACTED: 1,
        QUALIFIED: 1,
        CONVERTED: 1,
        LOST: 1,
      },
    });
    expect(adminRes.body.data.deals).toMatchObject({
      openCount: 2,
      pipelineValue: 27500,
      wonCount: 2,
      wonValue: 32000,
      lostCount: 1,
    });
    expect(adminRes.body.data.tasks).toEqual({
      pending: 3,
      overdue: 2,
      upcoming: 1,
      completed: 1,
    });
    // Inactive Maya with zero records is excluded; Ali & Sara included
    expect(adminRes.body.data.perRepSummary).toHaveLength(2);
    expect(adminRes.body.data.perRepSummary[0]).toMatchObject({
      rep: { name: 'Ali Raza' },
      leadsCount: 2,
      openDealsCount: 1,
      pipelineValue: 9500,
      wonDealsCount: 0,
      wonValue: 0,
      pendingTasksCount: 1,
      overdueTasksCount: 1,
    });
    expect(adminRes.body.data.perRepSummary[1]).toMatchObject({
      rep: { name: 'Sara Khan' },
      leadsCount: 3,
      openDealsCount: 1,
      pipelineValue: 18000,
      wonDealsCount: 2,
      wonValue: 32000,
      pendingTasksCount: 2,
      overdueTasksCount: 1,
    });

    // 2. Date range filter (last 7 days includes 25000 WON, excludes 7000 WON and 4000 LOST)
    const fromRecent = isoDateOnly(daysFromNow(-7));
    const toToday = isoDateOnly(new Date());
    const recentRes = await admin.agent.get(`/api/dashboard?from=${fromRecent}&to=${toToday}`);
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.data.deals).toMatchObject({
      openCount: 2,
      pipelineValue: 27500,
      wonCount: 1,
      wonValue: 25000,
      lostCount: 0,
    });
    expect(recentRes.body.data.perRepSummary[1]).toMatchObject({
      rep: { name: 'Sara Khan' },
      wonDealsCount: 1,
      wonValue: 25000,
    });

    // 3. Sales rep scoping: Ali sees only Ali's metrics and 1 row in perRepSummary
    const aliRes = await ali.agent.get('/api/dashboard');
    expect(aliRes.status).toBe(200);
    expect(aliRes.body.data.leads).toEqual({
      total: 2,
      unassigned: 0,
      byStatus: {
        NEW: 0,
        CONTACTED: 1,
        QUALIFIED: 0,
        CONVERTED: 0,
        LOST: 1,
      },
    });
    expect(aliRes.body.data.deals).toMatchObject({
      openCount: 1,
      pipelineValue: 9500,
      wonCount: 0,
      wonValue: 0,
      lostCount: 1,
    });
    expect(aliRes.body.data.tasks).toEqual({
      pending: 1,
      overdue: 1,
      upcoming: 0,
      completed: 1,
    });
    expect(aliRes.body.data.perRepSummary).toHaveLength(1);
    expect(aliRes.body.data.perRepSummary[0].rep.name).toBe('Ali Raza');
  });
});
