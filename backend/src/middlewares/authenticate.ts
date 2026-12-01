import type { NextFunction, Request, Response } from 'express';
import { verifySupabaseToken } from '../config/supabase.js';
import { ensureUserProvisioned } from '../modules/users/user.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing authentication token');
  }

  const verifiedUser = await verifySupabaseToken(token);
  await ensureUserProvisioned(verifiedUser);

  req.user = {
    id: verifiedUser.id,
    email: verifiedUser.email,
  };

  next();
});
