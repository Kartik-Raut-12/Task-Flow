import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { verifySupabaseToken } from '../../src/config/supabase.js';

describe('verifySupabaseToken', () => {
  const secret = env.SUPABASE_JWT_SECRET || 'test-jwt-secret-at-least-32-chars-long';
  const issuer = env.SUPABASE_URL
    ? `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`
    : undefined;

  async function createToken(
    claims: Record<string, unknown>,
    options?: { expiresIn?: string | number; signingSecret?: string },
  ) {
    const key = new TextEncoder().encode(options?.signingSecret ?? secret);
    let builder = new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience('authenticated')
      .setIssuedAt();

    if (issuer) {
      builder = builder.setIssuer(issuer);
    }

    builder = builder.setExpirationTime(options?.expiresIn ?? '1h');
    return builder.sign(key);
  }

  it.skipIf(!env.SUPABASE_JWT_SECRET)('verifies a valid HS256 Supabase-shaped JWT', async () => {
    const token = await createToken({
      sub: '11111111-1111-4111-8111-111111111111',
      email: 'alice@example.com',
      user_metadata: { full_name: 'Alice' },
    });

    const user = await verifySupabaseToken(token);
    expect(user).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'alice@example.com',
      name: 'Alice',
    });
  });

  it.skipIf(!env.SUPABASE_JWT_SECRET)('rejects an expired JWT with TOKEN_EXPIRED', async () => {
    const token = await createToken(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        email: 'alice@example.com',
      },
      { expiresIn: -10 },
    );

    await expect(verifySupabaseToken(token)).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
    });
  });

  it.skipIf(!env.SUPABASE_JWT_SECRET)('rejects a JWT signed with the wrong secret', async () => {
    const token = await createToken(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        email: 'alice@example.com',
      },
      { signingSecret: 'wrong-secret-key-that-should-fail-verification' },
    );

    await expect(verifySupabaseToken(token)).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('rejects malformed tokens', async () => {
    await expect(verifySupabaseToken('not.a.jwt')).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });
});
