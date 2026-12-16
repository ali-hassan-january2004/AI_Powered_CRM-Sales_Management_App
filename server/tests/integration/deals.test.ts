import { randomUUID } from 'crypto';
import { DealStage, Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { dealsRepository } from '../../src/modules/deals/deals.repository';
import { createUser, loginAgent, resetDb } from '../helpers/db';

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

async function createLeadAndCompany(ownerId: string, createdById: string) {
  const company = await prisma.company.create({
    data: { name: 'Acme Co', createdById },
  });
  const contact = await prisma.contact.create({
    data: { name: 'Bilal', email: `bilal-${randomUUID()}@acme.test`, companyId: company.id, createdById },
  });
  const lead = await prisma.lead.create({
    data: {
      name: 'Acme Lead',
      email: `lead-${randomUUID()}@acme.test`,
      ownerId,
      createdById,
      companyId: company.id,
      contactId: contact.id,
    },
  });
  return { company, contact, lead };
}

describe('Deals API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('authentication & ownership', () => {
    it('rejects unauthenticated requests with 401', async () => {
      expect((await request(app).get('/api/deals')).status).toBe(401);
      expect((await request(app).post('/api/deals').send({})).status).toBe(401);
    });

    it("blocks a sales rep from accessing another rep's deal or creating deals on another rep's lead", async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      const { company, lead } = await createLeadAndCompany(repB.user.id, admin.user.id);

      // Rep A cannot create a deal from Rep B's lead
      const crossCreate = await repA.agent.post('/api/deals').send({
        title: 'Sneaky Deal',
        value: 5000,
        leadId: lead.id,
        companyId: company.id,
      });
      expect(crossCreate.status).toBe(403);

      const created = await repB.agent.post('/api/deals').send({
        title: 'Rep B Deal',
        value: 12000,
        leadId: lead.id,
        companyId: company.id,
      });
      expect(created.status).toBe(201);
      const dealId = created.body.data.id;

      // Rep A cannot read, update, change stage or archive Rep B's deal
      expect((await repA.agent.get(`/api/deals/${dealId}`)).status).toBe(403);
      expect((await repA.agent.patch(`/api/deals/${dealId}`).send({ title: 'Hacked' })).status).toBe(403);
      expect(
        (await repA.agent.patch(`/api/deals/${dealId}/stage`).send({ stage: DealStage.IN_DISCUSSION })).status,
      ).toBe(403);
      expect((await repA.agent.delete(`/api/deals/${dealId}`)).status).toBe(403);

      // Rep A list does not include Rep B's deal
      const repAList = await repA.agent.get('/api/deals');
      expect(repAList.body.data).toHaveLength(0);

      // Admin sees it
      expect((await admin.agent.get(`/api/deals/${dealId}`)).status).toBe(200);
    });
  });

  describe('validation & bad IDs', () => {
    it('enforces company/contact requirement, non-negative value, and strict schemas', async () => {
      const rep = await createActor(Role.SALES_REP, 'rep@test.local');
      const { company, lead } = await createLeadAndCompany(rep.user.id, rep.user.id);

      const missingLink = await rep.agent.post('/api/deals').send({
        title: 'Missing Link Deal',
        value: 1000,
        leadId: lead.id,
      });
      expect(missingLink.status).toBe(400);

      const negativeVal = await rep.agent.post('/api/deals').send({
        title: 'Negative Deal',
        value: -10,
        leadId: lead.id,
        companyId: company.id,
      });
      expect(negativeVal.status).toBe(400);

      const created = await rep.agent.post('/api/deals').send({
        title: 'Valid Deal',
        value: 5000,
        leadId: lead.id,
        companyId: company.id,
      });
      expect(created.status).toBe(201);

      // Cannot strip the only company/contact link on update
      const stripLink = await rep.agent
        .patch(`/api/deals/${created.body.data.id}`)
        .send({ companyId: null });
      expect(stripLink.status).toBe(400);

      expect((await rep.agent.get('/api/deals/not-a-uuid')).status).toBe(400);
      expect((await rep.agent.get(`/api/deals/${randomUUID()}`)).status).toBe(404);
    });
  });

  describe('stage rules, history & transactions', () => {
    it('records initial history on create and appends history on every stage change', async () => {
      const rep = await createActor(Role.SALES_REP, 'rep@test.local');
      const { company, lead } = await createLeadAndCompany(rep.user.id, rep.user.id);

      const created = await rep.agent.post('/api/deals').send({
        title: 'ERP Rollout',
        value: 18000,
        leadId: lead.id,
        companyId: company.id,
      });
      expect(created.status).toBe(201);
      const dealId = created.body.data.id;
      expect(created.body.data.stage).toBe(DealStage.NEW_OPPORTUNITY);
      expect(created.body.data.stageHistory).toHaveLength(1);
      expect(created.body.data.stageHistory[0]).toMatchObject({
        fromStage: null,
        toStage: DealStage.NEW_OPPORTUNITY,
      });

      // Invalid skip is rejected without writing history
      const badJump = await rep.agent
        .patch(`/api/deals/${dealId}/stage`)
        .send({ stage: DealStage.WON });
      expect(badJump.status).toBe(400);

      // Step through stages and close as WON
      await rep.agent
        .patch(`/api/deals/${dealId}/stage`)
        .send({ stage: DealStage.IN_DISCUSSION });
      await rep.agent.patch(`/api/deals/${dealId}`).send({ stage: DealStage.PROPOSAL });
      const wonRes = await rep.agent
        .patch(`/api/deals/${dealId}/stage`)
        .send({ stage: DealStage.WON });
      expect(wonRes.status).toBe(200);
      expect(wonRes.body.data.stage).toBe(DealStage.WON);
      expect(wonRes.body.data.closedAt).toBeTruthy();
      expect(wonRes.body.data.stageHistory).toHaveLength(4);

      // Closed deal cannot change stage
      const afterClosed = await rep.agent
        .patch(`/api/deals/${dealId}/stage`)
        .send({ stage: DealStage.LOST });
      expect(afterClosed.status).toBe(400);
    });

    it('rolls back the deal stage update if recording stage history fails', async () => {
      const rep = await createActor(Role.SALES_REP, 'rep@test.local');
      const { company, lead } = await createLeadAndCompany(rep.user.id, rep.user.id);

      const created = await rep.agent.post('/api/deals').send({
        title: 'Atomic Deal',
        value: 2500,
        leadId: lead.id,
        companyId: company.id,
      });
      const dealId = created.body.data.id;

      // Force a FK error on dealStageHistory.create inside the transaction
      await expect(
        dealsRepository.updateWithStageHistory(
          dealId,
          { stage: DealStage.IN_DISCUSSION },
          {
            fromStage: DealStage.NEW_OPPORTUNITY,
            toStage: DealStage.IN_DISCUSSION,
            changedById: randomUUID(),
          },
        ),
      ).rejects.toThrow();

      const reloaded = await prisma.deal.findUniqueOrThrow({ where: { id: dealId } });
      expect(reloaded.stage).toBe(DealStage.NEW_OPPORTUNITY);
      const historyCount = await prisma.dealStageHistory.count({ where: { dealId } });
      expect(historyCount).toBe(1);
    });
  });
});
