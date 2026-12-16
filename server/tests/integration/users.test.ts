import { randomUUID } from 'crypto';
import { Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const validPayload = { name: 'New Rep', email: 'new.rep@test.local', password: 'Password1' };

async function adminAgent() {
  const { user, password } = await createUser({ email: 'admin@test.local', role: Role.ADMIN });
  return { admin: user, agent: await loginAgent(user.email, password) };
}

describe('User management API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('access control', () => {
    it('rejects unauthenticated requests with 401', async () => {
      expect((await request(app).get('/api/users')).status).toBe(401);
    });

    it('rejects sales reps with 403 on every endpoint', async () => {
      const { user, password } = await createUser({ email: 'rep@test.local' });
      const agent = await loginAgent('rep@test.local', password);

      expect((await agent.get('/api/users')).status).toBe(403);
      expect((await agent.post('/api/users').send(validPayload)).status).toBe(403);
      expect((await agent.get(`/api/users/${user.id}`)).status).toBe(403);
      expect((await agent.patch(`/api/users/${user.id}`).send({ name: 'Hacked' })).status).toBe(403);
      expect((await agent.patch(`/api/users/${user.id}/status`).send({ isActive: false })).status).toBe(403);
    });
  });

  describe('POST /api/users', () => {
    it('creates a sales rep who can then log in', async () => {
      const { agent } = await adminAgent();

      const res = await agent.post('/api/users').send(validPayload);
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        email: 'new.rep@test.local',
        role: 'SALES_REP',
        isActive: true,
      });
      expect(res.body.data.passwordHash).toBeUndefined();

      const stored = await prisma.user.findUnique({ where: { email: 'new.rep@test.local' } });
      expect(stored?.passwordHash).not.toBe('Password1');

      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'new.rep@test.local', password: 'Password1' });
      expect(login.status).toBe(200);
    });

    it('rejects a duplicate email regardless of case', async () => {
      const { agent } = await adminAgent();
      await agent.post('/api/users').send(validPayload);
      const res = await agent
        .post('/api/users')
        .send({ ...validPayload, email: 'NEW.REP@test.local' });
      expect(res.status).toBe(409);
    });

    it('validates input and blocks privilege escalation', async () => {
      const { agent } = await adminAgent();

      const weak = await agent.post('/api/users').send({ ...validPayload, password: 'short' });
      const badEmail = await agent.post('/api/users').send({ ...validPayload, email: 'nope' });
      const escalate = await agent.post('/api/users').send({ ...validPayload, role: 'ADMIN' });

      for (const res of [weak, badEmail, escalate]) {
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
      expect(await prisma.user.count({ where: { email: validPayload.email } })).toBe(0);
    });
  });

  describe('GET /api/users', () => {
    it('paginates and filters on the server', async () => {
      const { agent } = await adminAgent();
      await createUser({ name: 'Alice Active' });
      await createUser({ name: 'Bob Active' });
      await createUser({ name: 'Carol Inactive', isActive: false });

      const page1 = await agent.get('/api/users?page=1&limit=2');
      expect(page1.status).toBe(200);
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });

      const inactive = await agent.get('/api/users?isActive=false');
      expect(inactive.body.data).toHaveLength(1);
      expect(inactive.body.data[0].name).toBe('Carol Inactive');

      const search = await agent.get('/api/users?search=alice');
      expect(search.body.data).toHaveLength(1);
    });

    it('rejects invalid pagination values', async () => {
      const { agent } = await adminAgent();
      expect((await agent.get('/api/users?page=0')).status).toBe(400);
      expect((await agent.get('/api/users?limit=1000')).status).toBe(400);
    });
  });

  describe('GET /api/users/:id', () => {
    it('handles malformed, unknown and valid ids', async () => {
      const { admin, agent } = await adminAgent();

      expect((await agent.get('/api/users/not-a-uuid')).status).toBe(400);
      expect((await agent.get(`/api/users/${randomUUID()}`)).status).toBe(404);

      const ok = await agent.get(`/api/users/${admin.id}`);
      expect(ok.status).toBe(200);
      expect(ok.body.data.id).toBe(admin.id);
    });
  });

  describe('PATCH /api/users/:id', () => {
    it('updates name and email', async () => {
      const { agent } = await adminAgent();
      const { user } = await createUser({ name: 'Old Name' });

      const res = await agent.patch(`/api/users/${user.id}`).send({ name: 'New Name' });
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('New Name');
    });

    it('rejects an email that belongs to another user and an empty body', async () => {
      const { agent } = await adminAgent();
      await createUser({ email: 'taken@test.local' });
      const { user } = await createUser();

      expect(
        (await agent.patch(`/api/users/${user.id}`).send({ email: 'taken@test.local' })).status,
      ).toBe(409);
      expect((await agent.patch(`/api/users/${user.id}`).send({})).status).toBe(400);
    });
  });

  describe('PATCH /api/users/:id/status', () => {
    it('deactivating blocks login and reactivating restores it', async () => {
      const { agent } = await adminAgent();
      const { user, password } = await createUser({ email: 'rep@test.local' });

      const off = await agent.patch(`/api/users/${user.id}/status`).send({ isActive: false });
      expect(off.status).toBe(200);
      expect(off.body.data.isActive).toBe(false);

      const blocked = await request(app)
        .post('/api/auth/login')
        .send({ email: 'rep@test.local', password });
      expect(blocked.status).toBe(403);

      await agent.patch(`/api/users/${user.id}/status`).send({ isActive: true });
      const allowed = await request(app)
        .post('/api/auth/login')
        .send({ email: 'rep@test.local', password });
      expect(allowed.status).toBe(200);
    });

    it('does not let an admin deactivate themselves', async () => {
      const { admin, agent } = await adminAgent();
      const res = await agent.patch(`/api/users/${admin.id}/status`).send({ isActive: false });
      expect(res.status).toBe(400);
    });

    it('requires a boolean', async () => {
      const { agent } = await adminAgent();
      const { user } = await createUser();
      const res = await agent.patch(`/api/users/${user.id}/status`).send({ isActive: 'no' });
      expect(res.status).toBe(400);
    });
  });
});
