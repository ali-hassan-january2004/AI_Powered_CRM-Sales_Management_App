import { randomUUID } from 'crypto';
import { Role } from '@prisma/client';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { hashPassword } from '../../src/utils/password';

/** Safety net: tests delete data, so they must never run against the development database. */
export function assertTestDatabase() {
  const url = process.env.DATABASE_URL ?? '';
  const dbName = url.split('?')[0].split('/').pop() ?? '';
  if (!dbName.toLowerCase().includes('test')) {
    throw new Error(`Refusing to run tests against non-test database "${dbName}"`);
  }
}

export async function resetDb() {
  assertTestDatabase();
  await prisma.activity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.dealStageHistory.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
}

export async function createUser(
  overrides: Partial<{ name: string; email: string; password: string; role: Role; isActive: boolean }> = {},
) {
  const password = overrides.password ?? 'Password1';
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? 'Test User',
      email: (overrides.email ?? `user-${randomUUID()}@test.local`).toLowerCase(),
      passwordHash: await hashPassword(password),
      role: overrides.role ?? Role.SALES_REP,
      isActive: overrides.isActive ?? true,
    },
  });
  return { user, password };
}

/** Returns a supertest agent that keeps the session cookie between requests. */
export async function loginAgent(email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Test login failed with status ${res.status}`);
  return agent;
}
