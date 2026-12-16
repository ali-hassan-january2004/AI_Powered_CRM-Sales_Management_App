jest.mock('../../src/config/env', () => ({
  env: {
    OPENAI_API_KEY: 'test-api-key',
    OPENAI_MODEL: 'gpt-4o-mini',
    AI_TIMEOUT_MS: 20,
  },
}));

import { env } from '../../src/config/env';
import { generateAiText } from '../../src/modules/ai/ai.provider';

const configuredApiKey = env.OPENAI_API_KEY;

function mockResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('OpenAI provider wrapper', () => {
  afterEach(() => {
    env.OPENAI_API_KEY = configuredApiKey;
    jest.restoreAllMocks();
  });

  it('sends only the supplied prompts and returns non-empty completion text', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      mockResponse({ choices: [{ message: { content: ' A concise summary. ' } }] }),
    );

    await expect(
      generateAiText({ systemPrompt: 'system prompt', userPrompt: 'minimal facts' }),
    ).resolves.toBe('A concise summary.');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect((options?.headers as Record<string, string>).Authorization).toBe('Bearer test-api-key');
    expect(JSON.parse(String(options?.body))).toMatchObject({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'system prompt' },
        { role: 'user', content: 'minimal facts' },
      ],
    });
  });

  it('rejects requests when no API key is configured', async () => {
    env.OPENAI_API_KEY = '';

    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_NOT_CONFIGURED',
    });
  });

  it('maps provider failures to an explicit upstream error', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 429 }));

    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  });

  it('maps network failures to an explicit upstream error', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('network failure'));

    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_PROVIDER_ERROR',
    });
  });

  it('aborts requests that exceed the configured timeout', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Request aborted', 'AbortError')),
            { once: true },
          );
        }),
    );

    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      statusCode: 504,
      code: 'AI_TIMEOUT',
    });
  });

  it('rejects invalid provider response shapes and empty completions', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockResponse({ choices: [] }));
    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      code: 'AI_INVALID_RESPONSE',
    });

    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockResponse({ choices: [{ message: { content: '  ' } }] }),
    );
    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      code: 'AI_EMPTY_RESPONSE',
    });
  });

  it('rejects malformed JSON returned by the provider', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not-json'));

    await expect(generateAiText({ systemPrompt: 'system', userPrompt: 'facts' })).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_INVALID_RESPONSE',
    });
  });
});
