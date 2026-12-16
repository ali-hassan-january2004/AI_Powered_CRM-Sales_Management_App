import { randomUUID } from 'crypto';
import { LeadSource, LeadStatus, Priority, Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const validPayload = {
  name: 'Hamza Tariq',
  email: 'hamza.tariq@example.com',
  phone: '+92 300 1000001',
  source: LeadSource.WEBSITE,
  status: LeadStatus.NEW,
  priority: Priority.HIGH,
  notes: 'Interested in enterprise plan.',
};

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

describe('Leads API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('authentication & ownership', () => {
    it('rejects unauthenticated requests with 401', async () => {
      expect((await request(app).get('/api/leads')).status).toBe(401);
      expect((await request(app).post('/api/leads').send(validPayload)).status).toBe(401);
      expect((await request(app).get(`/api/leads/${randomUUID()}`)).status).toBe(401);
    });

    it('blocks a sales rep from reading, updating or archiving another rep or unassigned lead', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      const repBLead = await prisma.lead.create({
        data: {
          name: 'Rep B Lead',
          email: 'repb.lead@example.com',
          ownerId: repB.user.id,
          createdById: repB.user.id,
        },
      });
      const unassignedLead = await prisma.lead.create({
        data: {
          name: 'Unassigned Lead',
          email: 'unassigned@example.com',
          ownerId: null,
          createdById: admin.user.id,
        },
      });

      for (const targetId of [repBLead.id, unassignedLead.id]) {
        const getRes = await repA.agent.get(`/api/leads/${targetId}`);
        expect(getRes.status).toBe(403);
        expect(getRes.body.error.code).toBe('FORBIDDEN');

        const patchRes = await repA.agent.patch(`/api/leads/${targetId}`).send({ name: 'Hijacked' });
        expect(patchRes.status).toBe(403);

        const deleteRes = await repA.agent.delete(`/api/leads/${targetId}`);
        expect(deleteRes.status).toBe(403);
      }

      // Admin can access both
      expect((await admin.agent.get(`/api/leads/${repBLead.id}`)).status).toBe(200);
      expect((await admin.agent.get(`/api/leads/${unassignedLead.id}`)).status).toBe(200);
    });

    it('prevents sales reps from assigning leads to others or reassigning ownership', async () => {
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      const createOther = await repA.agent
        .post('/api/leads')
        .send({ ...validPayload, ownerId: repB.user.id });
      expect(createOther.status).toBe(403);

      const ownLead = await repA.agent.post('/api/leads').send(validPayload);
      expect(ownLead.status).toBe(201);
      expect(ownLead.body.data.ownerId).toBe(repA.user.id);

      const reassign = await repA.agent
        .patch(`/api/leads/${ownLead.body.data.id}`)
        .send({ ownerId: repB.user.id });
      expect(reassign.status).toBe(403);
    });
  });

  describe('validation & bad IDs', () => {
    it('rejects invalid payloads and unknown fields with 400', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');

      const missingName = await admin.agent.post('/api/leads').send({ email: 'ok@example.com' });
      const badEmail = await admin.agent.post('/api/leads').send({ name: 'Abc', email: 'bad' });
      const badStatus = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, status: 'INVALID_STATUS' });
      const extraField = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, createdById: admin.user.id });

      for (const res of [missingName, badEmail, badStatus, extraField]) {
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects non-existent or inactive relation IDs on create/update', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const { user: inactiveRep } = await createUser({
        email: 'inactive@test.local',
        isActive: false,
      });
      const archivedCompany = await prisma.company.create({
        data: { name: 'Old Co', createdById: admin.user.id, archivedAt: new Date() },
      });

      const badOwner = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, ownerId: inactiveRep.id });
      expect(badOwner.status).toBe(400);

      const badCompany = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, companyId: archivedCompany.id });
      expect(badCompany.status).toBe(400);

      const unknownContact = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, contactId: randomUUID() });
      expect(unknownContact.status).toBe(400);
    });

    it('returns 400 for malformed UUIDs and 404 for missing leads', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');

      expect((await admin.agent.get('/api/leads/not-a-uuid')).status).toBe(400);
      expect((await admin.agent.patch('/api/leads/not-a-uuid').send({ name: 'New' })).status).toBe(400);
      expect((await admin.agent.delete('/api/leads/not-a-uuid')).status).toBe(400);

      const missingId = randomUUID();
      expect((await admin.agent.get(`/api/leads/${missingId}`)).status).toBe(404);
      expect((await admin.agent.patch(`/api/leads/${missingId}`).send({ name: 'New' })).status).toBe(404);
      expect((await admin.agent.delete(`/api/leads/${missingId}`)).status).toBe(404);
    });

    it('rejects empty PATCH body and invalid query parameters', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const created = await admin.agent.post('/api/leads').send(validPayload);
      const leadId = created.body.data.id;

      expect((await admin.agent.patch(`/api/leads/${leadId}`).send({})).status).toBe(400);
      expect((await admin.agent.get('/api/leads?page=0')).status).toBe(400);
      expect((await admin.agent.get('/api/leads?sortBy=passwordHash')).status).toBe(400);
    });
  });

  describe('CRUD, search, filters, sorting, pagination & soft delete', () => {
    it('supports full CRUD lifecycle and hides soft-deleted leads', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const rep = await createActor(Role.SALES_REP, 'rep@test.local');

      const created = await admin.agent
        .post('/api/leads')
        .send({ ...validPayload, ownerId: rep.user.id });
      expect(created.status).toBe(201);
      const leadId = created.body.data.id;

      const updated = await rep.agent
        .patch(`/api/leads/${leadId}`)
        .send({ status: LeadStatus.QUALIFIED, phone: '' });
      expect(updated.status).toBe(200);
      expect(updated.body.data.status).toBe(LeadStatus.QUALIFIED);
      expect(updated.body.data.phone).toBeNull();

      const archived = await rep.agent.delete(`/api/leads/${leadId}`);
      expect(archived.status).toBe(200);
      expect(archived.body.data.archivedAt).toBeTruthy();

      expect((await admin.agent.get(`/api/leads/${leadId}`)).status).toBe(404);
      const list = await admin.agent.get('/api/leads');
      expect(list.body.data).toHaveLength(0);

      const inDb = await prisma.lead.findUnique({ where: { id: leadId } });
      expect(inDb?.archivedAt).not.toBeNull();
    });

    it('filters by status, source, owner, searches, sorts, and paginates on the server', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      await prisma.lead.createMany({
        data: [
          {
            name: 'Alpha Lead',
            email: 'alpha@example.com',
            status: LeadStatus.NEW,
            source: LeadSource.WEBSITE,
            priority: Priority.LOW,
            ownerId: repA.user.id,
            createdById: admin.user.id,
          },
          {
            name: 'Beta Lead',
            email: 'beta@example.com',
            status: LeadStatus.QUALIFIED,
            source: LeadSource.REFERRAL,
            priority: Priority.HIGH,
            ownerId: repA.user.id,
            createdById: admin.user.id,
          },
          {
            name: 'Gamma Lead',
            email: 'gamma@example.com',
            status: LeadStatus.QUALIFIED,
            source: LeadSource.WEBSITE,
            priority: Priority.MEDIUM,
            ownerId: repB.user.id,
            createdById: admin.user.id,
          },
          {
            name: 'Delta Unassigned',
            email: 'delta@example.com',
            status: LeadStatus.NEW,
            source: LeadSource.OTHER,
            priority: Priority.MEDIUM,
            ownerId: null,
            createdById: admin.user.id,
          },
        ],
      });

      // Rep A sees only their 2 leads even when attempting to filter by rep B
      const repList = await repA.agent.get('/api/leads');
      expect(repList.status).toBe(200);
      expect(repList.body.meta.total).toBe(2);

      const repSpoof = await repA.agent.get(`/api/leads?ownerId=${repB.user.id}`);
      expect(repSpoof.status).toBe(200);
      expect(repSpoof.body.data).toHaveLength(0);

      // Admin pagination & sorting
      const page1 = await admin.agent.get('/api/leads?page=1&limit=2&sortBy=name&sortOrder=asc');
      expect(page1.status).toBe(200);
      expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
      expect(page1.body.data.map((l: { name: string }) => l.name)).toEqual([
        'Alpha Lead',
        'Beta Lead',
      ]);

      // Filters & search
      const qualifiedWebsite = await admin.agent.get(
        '/api/leads?status=QUALIFIED&source=WEBSITE',
      );
      expect(qualifiedWebsite.body.data).toHaveLength(1);
      expect(qualifiedWebsite.body.data[0].name).toBe('Gamma Lead');

      const unassigned = await admin.agent.get('/api/leads?ownerId=unassigned');
      expect(unassigned.body.data).toHaveLength(1);
      expect(unassigned.body.data[0].name).toBe('Delta Unassigned');

      const search = await admin.agent.get('/api/leads?search=beta@');
      expect(search.body.data).toHaveLength(1);
      expect(search.body.data[0].name).toBe('Beta Lead');
    });
  });
});
