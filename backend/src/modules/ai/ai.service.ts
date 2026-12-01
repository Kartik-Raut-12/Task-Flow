import { z } from 'zod';
import { env } from '../../config/env.js';
import { getGeminiClient } from '../../config/gemini.js';
import { AppError } from '../../utils/app-error.js';
import { logger } from '../../utils/logger.js';
import type { SuggestTaskDto } from './ai.types.js';

const AI_TIMEOUT_MS = 8_000;
const FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

const aiOutputSchema = z.object({
  suggestedTitle: z.string().trim().min(1).max(200),
  suggestedDescription: z.string().trim().min(1).max(1000),
});

async function withAbortTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('AI request timed out')), timeoutMs);

  try {
    return await Promise.race([
      fn(controller.signal),
      new Promise<T>((_resolve, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => reject(new Error('AI request timed out')),
          { once: true },
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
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

  const modelsToTry = Array.from(new Set([env.GEMINI_MODEL, ...FALLBACK_MODELS]));
  let lastError: unknown;

  for (const model of modelsToTry) {
    try {
      const response = await withAbortTimeout(
        (abortSignal) =>
          client.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
              temperature: 0.3,
              maxOutputTokens: 500,
              abortSignal,
            },
          }),
        AI_TIMEOUT_MS,
      );

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }

      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsedJson = JSON.parse(cleanedJson) as unknown;
      const validated = aiOutputSchema.parse(parsedJson);

      return {
        rawInput,
        suggestedTitle: validated.suggestedTitle,
        suggestedDescription: validated.suggestedDescription,
      };
    } catch (error) {
      lastError = error;
      logger.warn('Gemini AI model attempt failed', {
        model,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logger.warn('All Gemini AI models failed', {
    reason: lastError instanceof Error ? lastError.message : String(lastError),
  });
  throw new AppError(
    503,
    'AI_UNAVAILABLE',
    'AI suggestion service is temporarily unavailable. You can create the task manually.',
  );
}
