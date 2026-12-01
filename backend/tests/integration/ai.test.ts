import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import * as geminiConfig from '../../src/config/gemini.js';

const canRunLiveTests = Boolean(env.DATABASE_URL && env.SUPABASE_JWT_SECRET);

async function signTestJwt(user: { id: string; email: string; name?: string }): Promise<string> {
  const key = new TextEncoder().encode(env.SUPABASE_JWT_SECRET!);
  let builder = new SignJWT({
    sub: user.id,
    email: user.email,
    ...(user.name ? { user_metadata: { full_name: user.name } } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('1h');

  if (env.SUPABASE_URL) {
    builder = builder.setIssuer(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`);
  }

  return builder.sign(key);
}

describe.skipIf(!canRunLiveTests)('AI Task Suggestion API (Gemini)', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `ai-a-${randomUUID()}@taskflow.test`,
    name: 'AI User',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userA.id } });
    await prisma.$disconnect();
  });

  it('requires authentication and validates minimum input length', async () => {
    const unauth = await request(app)
      .post('/api/v1/ai/tasks/suggest')
      .send({ input: 'follow up with designer' });
    expect(unauth.status).toBe(401);

    const token = await signTestJwt(userA);
    const tooShort = await request(app)
      .post('/api/v1/ai/tasks/suggest')
      .set('Authorization', `Bearer ${token}`)
      .send({ input: 'hi' });
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns structured suggestion when Gemini succeeds and 503 when unavailable', async () => {
    const token = await signTestJwt(userA);

    vi.spyOn(geminiConfig, 'getGeminiClient').mockReturnValue({
      models: {
        generateContent: vi.fn().mockResolvedValue({
          text: JSON.stringify({
            suggestedTitle: 'Follow up with UI Designer',
            suggestedDescription: 'Send a Slack message to confirm wireframe delivery status.',
          }),
        }),
      },
    } as unknown as ReturnType<typeof geminiConfig.getGeminiClient>);

    const okRes = await request(app)
      .post('/api/v1/ai/tasks/suggest')
      .set('Authorization', `Bearer ${token}`)
      .send({ input: 'follow up with designer' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data).toEqual({
      rawInput: 'follow up with designer',
      suggestedTitle: 'Follow up with UI Designer',
      suggestedDescription: 'Send a Slack message to confirm wireframe delivery status.',
    });

    vi.spyOn(geminiConfig, 'getGeminiClient').mockReturnValue(null);

    const unavailableRes = await request(app)
      .post('/api/v1/ai/tasks/suggest')
      .set('Authorization', `Bearer ${token}`)
      .send({ input: 'follow up with designer' });

    expect(unavailableRes.status).toBe(503);
    expect(unavailableRes.body.error.code).toBe('AI_UNAVAILABLE');
  });
});
