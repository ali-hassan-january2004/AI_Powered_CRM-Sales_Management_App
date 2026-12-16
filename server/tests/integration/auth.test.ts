import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

describe('Auth API', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and sets an httpOnly cookie', async () => {
      const { user, password } = await createUser({ email: 'rep@test.local' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'REP@test.local', password });

      expect(res.status).toBe(200);
      expect(res.body.data.user).toMatchObject({
        id: user.id,
        email: 'rep@test.local',
        role: 'SALES_REP',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
      expect(cookies.some((cookie) => cookie.startsWith('crm_token=') && cookie.includes('HttpOnly'))).toBe(
        true,
      );
    });

    it('returns the same 401 for a wrong password and an unknown email', async () => {
      await createUser({ email: 'rep@test.local' });

      const wrongPassword = await request(app)
        .post('/api/auth/login')
        .send({ email: 'rep@test.local', password: 'WrongPass1' });
      const unknownEmail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@test.local', password: 'WrongPass1' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
    });

    it('blocks deactivated users with 403', async () => {
      const { password } = await createUser({ email: 'off@test.local', isActive: false });
      const res = await request(app).post('/api/auth/login').send({ email: 'off@test.local', password });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DEACTIVATED');
    });

    it('validates the payload', async () => {
      const missingPassword = await request(app).post('/api/auth/login').send({ email: 'a@test.local' });
      const badEmail = await request(app).post('/api/auth/login').send({ email: 'nope', password: 'x' });
      const extraField = await request(app)
        .post('/api/auth/login')
        .send({ email: 'a@test.local', password: 'x', role: 'ADMIN' });

      for (const res of [missingPassword, badEmail, extraField]) {
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('GET /api/auth/me', () => {
    it('rejects requests without a session', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns the current user for a logged-in session', async () => {
      const { password } = await createUser({ email: 'rep@test.local' });
      const agent = await loginAgent('rep@test.local', password);
      const res = await agent.get('/api/auth/me');
      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('rep@test.local');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects a malformed cookie', async () => {
      const res = await request(app).get('/api/auth/me').set('Cookie', 'crm_token=not-a-jwt');
      expect(res.status).toBe(401);
    });

    it('rejects a token signed with the wrong secret', async () => {
      const { user } = await createUser();
      const forged = jwt.sign({}, 'another-secret-another-secret', { subject: user.id });
      const res = await request(app).get('/api/auth/me').set('Cookie', `crm_token=${forged}`);
      expect(res.status).toBe(401);
    });

    it('stops working immediately when the user is deactivated mid-session', async () => {
      const { user, password } = await createUser({ email: 'rep@test.local' });
      const agent = await loginAgent('rep@test.local', password);

      await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

      const res = await agent.get('/api/auth/me');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DEACTIVATED');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('ends the session', async () => {
      const { password } = await createUser({ email: 'rep@test.local' });
      const agent = await loginAgent('rep@test.local', password);

      expect((await agent.post('/api/auth/logout')).status).toBe(200);
      expect((await agent.get('/api/auth/me')).status).toBe(401);
    });
  });
});