import { Role } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';
import { bootstrapInitialAdmin } from '../../src/modules/users/bootstrapAdmin';
import { loginAgent, resetDb } from '../helpers/db';

describe('Initial administrator bootstrap', () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates the first admin with a hashed password that can log in', async () => {
    const admin = await bootstrapInitialAdmin({
      name: 'Production Admin',
      email: 'admin@example.test',
      password: 'LongProductionPassword123',
    });

    expect(admin).toMatchObject({
      name: 'Production Admin',
      email: 'admin@example.test',
      role: Role.ADMIN,
      isActive: true,
    });
    const stored = await prisma.user.findUnique({ where: { id: admin.id } });
    expect(stored?.passwordHash).not.toBe('LongProductionPassword123');
    await expect(loginAgent(admin.email, 'LongProductionPassword123')).resolves.toBeDefined();
  });

  it('refuses to create another admin once one exists', async () => {
    await bootstrapInitialAdmin({
      name: 'First Admin',
      email: 'first-admin@example.test',
      password: 'LongProductionPassword123',
    });

    await expect(
      bootstrapInitialAdmin({
        name: 'Second Admin',
        email: 'second-admin@example.test',
        password: 'AnotherProductionPassword123',
      }),
    ).rejects.toThrow('administrator already exists');
    expect(await prisma.user.count({ where: { role: Role.ADMIN } })).toBe(1);
  });

  it('requires a strong one-time bootstrap password', async () => {
    await expect(
      bootstrapInitialAdmin({
        name: 'Weak Admin',
        email: 'weak-admin@example.test',
        password: 'Password1',
      }),
    ).rejects.toThrow('at least 16 characters');
    expect(await prisma.user.count({ where: { role: Role.ADMIN } })).toBe(0);
  });
});
