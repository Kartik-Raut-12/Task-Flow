import { z } from 'zod';
import { env } from '../../config/env.js';
import { getGeminiClient } from '../../config/gemini.js';
import { AppError } from '../../utils/app-error.js';
import { logger } from '../../utils/logger.js';
import type { SuggestTaskDto } from './ai.types.js';

const AI_TIMEOUT_MS = 8000;

const aiOutputSchema = z.object({
  suggestedTitle: z.string().trim().min(1).max(200),
  suggestedDescription: z.string().trim().min(1).max(1000),
});

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('AI request timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export async function suggestTaskDetails(rawInput: string): Promise<SuggestTaskDto> {
  const client = getGeminiClient();
  if (!client) {
    throw new AppError(
      503,
      'AI_UNAVAILABLE',
      'AI suggestion service is not configured on the server',
    );
  }

  const prompt = [
    'You are a productivity assistant.',
    'Convert the user task note into a concise, actionable task title and a clear 1-2 sentence description.',
    'Respond strictly with valid JSON matching: {"suggestedTitle": string, "suggestedDescription": string}.',
    `User input: ${JSON.stringify(rawInput)}`,
  ].join('\n');

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.3,
          maxOutputTokens: 300,
        },
      }),
      AI_TIMEOUT_MS,
    );

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const parsedJson = JSON.parse(text) as unknown;
    const validated = aiOutputSchema.parse(parsedJson);

    return {
      rawInput,
      suggestedTitle: validated.suggestedTitle,
      suggestedDescription: validated.suggestedDescription,
    };
  } catch (error) {
    logger.warn('Gemini AI suggestion failed', {
      reason: error instanceof Error ? error.message : String(error),
    });
    throw new AppError(
      503,
      'AI_UNAVAILABLE',
      'AI suggestion service is temporarily unavailable. You can create the task manually.',
    );
  }
}
