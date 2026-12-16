jest.mock('../../src/modules/ai/ai.provider', () => ({
  generateAiText: jest.fn(),
}));

import { Role } from '@prisma/client';
import request from 'supertest';
import { generateAiText } from '../../src/modules/ai/ai.provider';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createUser, loginAgent, resetDb } from '../helpers/db';

const generateAiTextMock = generateAiText as jest.MockedFunction<typeof generateAiText>;

async function createActor(role: Role, email: string) {
  const { user, password } = await createUser({ email, role });
  return { user, agent: await loginAgent(user.email, password) };
}

describe('AI lead email draft API', () => {
  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication and lead ownership', async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const owner = await createActor(Role.SALES_REP, 'owner@test.local');
    const otherRep = await createActor(Role.SALES_REP, 'other@test.local');
    const lead = await prisma.lead.create({
      data: {
        name: 'Owned Lead',
        email: 'owned@example.com',
        ownerId: owner.user.id,
        createdById: admin.user.id,
      },
    });

    expect((await request(app).post(`/api/leads/${lead.id}/ai-email-draft`)).status).toBe(401);
    expect((await otherRep.agent.post(`/api/leads/${lead.id}/ai-email-draft`)).status).toBe(403);
    expect(generateAiTextMock).not.toHaveBeenCalled();
  });

  it('returns validated subject and body from a minimal prompt without sending email', async () => {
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
    generateAiTextMock.mockResolvedValue(
      JSON.stringify({
        subject: 'Following up on your CRM needs',
        body: 'Hello Hamza, I would be happy to discuss your CRM integration needs.',
      }),
    );

    const response = await rep.agent.post(`/api/leads/${lead.id}/ai-email-draft`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      subject: 'Following up on your CRM needs',
      body: 'Hello Hamza, I would be happy to discuss your CRM integration needs.',
    });
    expect(generateAiTextMock).toHaveBeenCalledWith(
      expect.objectContaining({ responseFormat: 'json_object' }),
    );
    const prompt = generateAiTextMock.mock.calls[0][0];
    expect(prompt.systemPrompt).toContain('Do not invent missing facts');
    expect(prompt.userPrompt).toContain('Interested in an enterprise CRM integration.');
    expect(prompt.userPrompt).not.toContain('hamza@example.com');
    expect(prompt.userPrompt).not.toContain('+1-555-0100');
  });

  it('rejects malformed or incomplete provider drafts', async () => {
    const admin = await createActor(Role.ADMIN, 'admin@test.local');
    const lead = await prisma.lead.create({
      data: {
        name: 'Draft Validation Lead',
        email: 'draft-validation@example.com',
        ownerId: admin.user.id,
        createdById: admin.user.id,
      },
    });

    generateAiTextMock.mockResolvedValueOnce('not json');
    const malformed = await admin.agent.post(`/api/leads/${lead.id}/ai-email-draft`);
    expect(malformed.status).toBe(502);
    expect(malformed.body.error.code).toBe('AI_INVALID_RESPONSE');

    generateAiTextMock.mockResolvedValueOnce(JSON.stringify({ subject: ' ', body: 'A body' }));
    const incomplete = await admin.agent.post(`/api/leads/${lead.id}/ai-email-draft`);
    expect(incomplete.status).toBe(502);
    expect(incomplete.body.error.code).toBe('AI_INVALID_RESPONSE');
  });
});
