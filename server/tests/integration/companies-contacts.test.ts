import { randomUUID } from 'crypto';
import { Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  const agent = await loginAgent(user.email, password);
  return { user, agent };
}

describe('Companies & Contacts API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Companies API', () => {
    it('rejects unauthenticated requests with 401', async () => {
      expect((await request(app).get('/api/companies')).status).toBe(401);
      expect((await request(app).post('/api/companies').send({ name: 'Acme' })).status).toBe(401);
    });

    it('validates payloads and bad IDs', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');

      expect((await admin.agent.post('/api/companies').send({ name: 'A' })).status).toBe(400);
      expect(
        (await admin.agent.post('/api/companies').send({ name: 'Acme', website: 'not-a-url' }))
          .status,
      ).toBe(400);
      expect(
        (
          await admin.agent
            .post('/api/companies')
            .send({ name: 'Acme', createdById: admin.user.id })
        ).status,
      ).toBe(400);

      expect((await admin.agent.get('/api/companies/not-a-uuid')).status).toBe(400);
      expect((await admin.agent.get(`/api/companies/${randomUUID()}`)).status).toBe(404);
    });

    it('allows shared read across reps, restricts edit/archive to creator or admin, and scopes related leads', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      const created = await repA.agent.post('/api/companies').send({
        name: 'Acme Traders',
        website: 'https://acme.example.com',
        industry: 'Retail',
      });
      expect(created.status).toBe(201);
      const companyId = created.body.data.id;

      // Link a contact and two leads (one owned by repA, one by repB)
      await prisma.contact.create({
        data: { name: 'Bilal', email: 'bilal@acme.example.com', companyId, createdById: repA.user.id },
      });
      await prisma.lead.createMany({
        data: [
          {
            name: 'RepA Lead',
            email: 'repa.lead@example.com',
            companyId,
            ownerId: repA.user.id,
            createdById: repA.user.id,
          },
          {
            name: 'RepB Lead',
            email: 'repb.lead@example.com',
            companyId,
            ownerId: repB.user.id,
            createdById: repB.user.id,
          },
        ],
      });

      // Rep B can read the shared company, and sees only Rep B's own linked lead
      const repBList = await repB.agent.get('/api/companies?search=acme');
      expect(repBList.status).toBe(200);
      expect(repBList.body.data).toHaveLength(1);

      const repBDetail = await repB.agent.get(`/api/companies/${companyId}`);
      expect(repBDetail.status).toBe(200);
      expect(repBDetail.body.data.contacts).toHaveLength(1);
      expect(repBDetail.body.data.leads.map((l: { name: string }) => l.name)).toEqual(['RepB Lead']);

      // Admin sees all linked leads
      const adminDetail = await admin.agent.get(`/api/companies/${companyId}`);
      expect(adminDetail.body.data.leads).toHaveLength(2);

      // Rep B cannot edit or archive Rep A's company
      expect(
        (await repB.agent.patch(`/api/companies/${companyId}`).send({ name: 'Renamed' })).status,
      ).toBe(403);
      expect((await repB.agent.delete(`/api/companies/${companyId}`)).status).toBe(403);

      // Creator Rep A can edit, and Admin can archive
      const updated = await repA.agent
        .patch(`/api/companies/${companyId}`)
        .send({ industry: 'Wholesale', website: '' });
      expect(updated.status).toBe(200);
      expect(updated.body.data.industry).toBe('Wholesale');
      expect(updated.body.data.website).toBeNull();

      const archived = await admin.agent.delete(`/api/companies/${companyId}`);
      expect(archived.status).toBe(200);
      expect((await admin.agent.get(`/api/companies/${companyId}`)).status).toBe(404);
      expect((await admin.agent.get('/api/companies')).body.data).toHaveLength(0);
    });
  });

  describe('Contacts API', () => {
    it('validates payloads, duplicate emails, archived company refs, and bad IDs', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const archivedCo = await prisma.company.create({
        data: { name: 'Archived Co', createdById: admin.user.id, archivedAt: new Date() },
      });

      expect((await admin.agent.post('/api/contacts').send({ name: 'X' })).status).toBe(400);
      expect(
        (await admin.agent.post('/api/contacts').send({ name: 'Valid', email: 'not-email' })).status,
      ).toBe(400);
      expect(
        (await admin.agent.post('/api/contacts').send({ name: 'Valid', companyId: archivedCo.id }))
          .status,
      ).toBe(400);

      await admin.agent
        .post('/api/contacts')
        .send({ name: 'First', email: 'unique@example.com' });
      const dup = await admin.agent
        .post('/api/contacts')
        .send({ name: 'Second', email: 'UNIQUE@example.com' });
      expect(dup.status).toBe(409);

      expect((await admin.agent.get('/api/contacts/not-a-uuid')).status).toBe(400);
      expect((await admin.agent.get(`/api/contacts/${randomUUID()}`)).status).toBe(404);
    });

    it('supports shared directory reads, creator/admin write guard, company filter, and scoped related leads', async () => {
      const admin = await createActor(Role.ADMIN, 'admin@test.local');
      const repA = await createActor(Role.SALES_REP, 'repa@test.local');
      const repB = await createActor(Role.SALES_REP, 'repb@test.local');

      const company = await prisma.company.create({
        data: { name: 'Globex', createdById: admin.user.id },
      });

      const created = await repA.agent.post('/api/contacts').send({
        name: 'Farah Anwar',
        email: 'farah@globex.example.com',
        phone: '+92 300 0000002',
        companyId: company.id,
      });
      expect(created.status).toBe(201);
      const contactId = created.body.data.id;

      await prisma.lead.createMany({
        data: [
          {
            name: 'Lead A',
            email: 'leada@example.com',
            contactId,
            ownerId: repA.user.id,
            createdById: repA.user.id,
          },
          {
            name: 'Lead B',
            email: 'leadb@example.com',
            contactId,
            ownerId: repB.user.id,
            createdById: repB.user.id,
          },
        ],
      });

      const listByCompany = await repB.agent.get(`/api/contacts?companyId=${company.id}`);
      expect(listByCompany.status).toBe(200);
      expect(listByCompany.body.data).toHaveLength(1);

      const repBDetail = await repB.agent.get(`/api/contacts/${contactId}`);
      expect(repBDetail.status).toBe(200);
      expect(repBDetail.body.data.company.name).toBe('Globex');
      expect(repBDetail.body.data.leads.map((l: { name: string }) => l.name)).toEqual(['Lead B']);

      // Rep B blocked from modifying/archiving Rep A's contact
      expect(
        (await repB.agent.patch(`/api/contacts/${contactId}`).send({ name: 'Changed' })).status,
      ).toBe(403);
      expect((await repB.agent.delete(`/api/contacts/${contactId}`)).status).toBe(403);

      // Creator can update & archive
      const updated = await repA.agent
        .patch(`/api/contacts/${contactId}`)
        .send({ phone: '', companyId: null });
      expect(updated.status).toBe(200);
      expect(updated.body.data.phone).toBeNull();
      expect(updated.body.data.companyId).toBeNull();

      const archived = await repA.agent.delete(`/api/contacts/${contactId}`);
      expect(archived.status).toBe(200);
      expect((await admin.agent.get(`/api/contacts/${contactId}`)).status).toBe(404);
    });
  });
});
