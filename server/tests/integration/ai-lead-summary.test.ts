jest.mock('../../src/modules/ai/ai.provider', () => ({
  generateAiText: jest.fn(),
}));

import { Role } from '@prisma/client';
import request from 'supertest';
import { generateAiText } from '../../src/modules/ai/ai.provider';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { AppError } from '../../src/utils/AppError';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const generateAiTextMock = generateAiText as jest.MockedFunction<typeof generateAiText>;

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  return { user, agent: await loginAgent(user.email, password) };
}

describe('AI lead summary API', () => {
  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication and lead ownership', async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const repA = await createActor(Role.SALES_REP, 'repa@test.local');
    const repB = await createActor(Role.SALES_REP, 'repb@test.local');
    const lead = await prisma.lead.create({
      data: {
        name: 'Rep B Lead',
        email: 'repb.lead@example.com',
        ownerId: repB.user.id,
        createdById: admin.user.id,
      },
    });

    expect((await request(app).post(`/api/leads/${lead.id}/ai-summary`)).status).toBe(401);
    expect((await repA.agent.post(`/api/leads/${lead.id}/ai-summary`)).status).toBe(403);
    expect(generateAiTextMock).not.toHaveBeenCalled();
  });

  it('generates a summary from minimal lead facts without sending email or phone', async () => {
    const rep = await createActor(Role.SALES_REP, 'rep@test.local');
    const lead = await prisma.lead.create({
      data: {
        name: 'Hamza Tariq',
        email: 'hamza@example.com',
        phone: '+1-555-0100',
        notes: 'Interested in an enterprise CRM integration.',
        ownerId: rep.user.id,
        createdById: rep.user.id,
      },
    });
    generateAiTextMock.mockResolvedValue('Interested in an enterprise CRM integration.');

    const response = await rep.agent.post(`/api/leads/${lead.id}/ai-summary`);

    expect(response.status).toBe(200);
    expect(response.body.data.summary).toBe('Interested in an enterprise CRM integration.');
    expect(generateAiTextMock).toHaveBeenCalledTimes(1);
    const prompt = generateAiTextMock.mock.calls[0][0];
    expect(prompt.systemPrompt).toContain('Do not invent missing facts');
    expect(prompt.userPrompt).toContain('Interested in an enterprise CRM integration.');
    expect(prompt.userPrompt).not.toContain('hamza@example.com');
    expect(prompt.userPrompt).not.toContain('+1-555-0100');
  });

  it('returns 404 for an unknown lead and surfaces provider errors', async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const missing = await admin.agent.post('/api/leads/00000000-0000-4000-8000-000000000000/ai-summary');
    expect(missing.status).toBe(404);
    expect(generateAiTextMock).not.toHaveBeenCalled();

    const lead = await prisma.lead.create({
      data: {
        name: 'Provider Failure Lead',
        email: 'failure@example.com',
        ownerId: admin.user.id,
        createdById: admin.user.id,
      },
    });
    generateAiTextMock.mockRejectedValue(new AppError(504, 'AI provider request timed out', 'AI_TIMEOUT'));

    const failed = await admin.agent.post(`/api/leads/${lead.id}/ai-summary`);
    expect(failed.status).toBe(504);
    expect(failed.body.error.code).toBe('AI_TIMEOUT');
  });
});
