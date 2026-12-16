import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';

const OPENAI_CHAT_COMPLETIONS_URL = 'https://api.openai.com/v1/chat/completions';

export interface GenerateAiTextInput {
  systemPrompt: string;
  userPrompt: string;
  responseFormat?: 'json_object';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readCompletionText(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.choices) || payload.choices.length === 0) {
    throw new AppError(502, 'AI provider returned an invalid response', 'AI_INVALID_RESPONSE');
  }

  const choice = payload.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message) || typeof choice.message.content !== 'string') {
    throw new AppError(502, 'AI provider returned an invalid response', 'AI_INVALID_RESPONSE');
  }

  const content = choice.message.content.trim();
  if (!content) {
    throw new AppError(502, 'AI provider returned an empty response', 'AI_EMPTY_RESPONSE');
  }
  return content;
}

export async function generateAiText(input: GenerateAiTextInput): Promise<string> {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(503, 'AI provider is not configured', 'AI_NOT_CONFIGURED');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch(OPENAI_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          messages: [
            { role: 'system', content: input.systemPrompt },
            { role: 'user', content: input.userPrompt },
          ],
          ...(input.responseFormat ? { response_format: { type: input.responseFormat } } : {}),
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new AppError(504, 'AI provider request timed out', 'AI_TIMEOUT');
      }
      if (error instanceof TypeError) {
        throw new AppError(502, 'Could not reach the AI provider', 'AI_PROVIDER_ERROR');
      }
      throw error;
    }

    if (!response.ok) {
      throw new AppError(502, 'AI provider request failed', 'AI_PROVIDER_ERROR', {
        status: response.status,
      });
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (isRecord(error) && error.name === 'SyntaxError') {
        throw new AppError(502, 'AI provider returned an invalid response', 'AI_INVALID_RESPONSE');
      }
      throw error;
    }

    return readCompletionText(payload);
  } finally {
    clearTimeout(timeout);
  }
}
