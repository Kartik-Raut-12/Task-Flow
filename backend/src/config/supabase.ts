import { createRemoteJWKSet, decodeProtectedHeader, errors as joseErrors, jwtVerify } from 'jose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

export interface VerifiedJwtUser {
  id: string;
  email: string;
  name?: string;
}

const claimsSchema = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  user_metadata: z
    .object({
      name: z.string().optional(),
      full_name: z.string().optional(),
    })
    .optional(),
});

let cachedJwksUrl: string | null = null;
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getSupabaseIssuer(): string | undefined {
  if (!env.SUPABASE_URL) {
    return undefined;
  }
  return `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`;
}

function getJwksClient(): ReturnType<typeof createRemoteJWKSet> {
  if (!env.SUPABASE_URL) {
    throw new AppError(500, 'AUTH_NOT_CONFIGURED', 'Supabase URL is not configured');
  }
  const jwksUrl = `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`;
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return cachedJwks;
}

export async function verifySupabaseToken(token: string): Promise<VerifiedJwtUser> {
  let alg: string | undefined;
  try {
    const header = decodeProtectedHeader(token);
    alg = header.alg;
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
  }

  const issuer = getSupabaseIssuer();
  const verifyOptions = {
    ...(issuer ? { issuer } : {}),
    audience: 'authenticated',
  };

  try {
    let payload: unknown;

    if (alg?.startsWith('HS')) {
      if (!env.SUPABASE_JWT_SECRET) {
        throw new AppError(401, 'UNAUTHORIZED', 'Token signing algorithm is not supported');
      }
      const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
      const result = await jwtVerify(token, secret, verifyOptions);
      payload = result.payload;
    } else {
      const jwks = getJwksClient();
      const result = await jwtVerify(token, jwks, verifyOptions);
      payload = result.payload;
    }

    const parsed = claimsSchema.safeParse(payload);
    if (!parsed.success) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing required claims');
    }

    const name =
      parsed.data.user_metadata?.full_name ?? parsed.data.user_metadata?.name ?? undefined;

    return {
      id: parsed.data.sub,
      email: parsed.data.email,
      ...(name ? { name } : {}),
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof joseErrors.JWTExpired) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired');
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
  }
}
