import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  getMyProfile,
  getUserSettings,
  updateMyProfile,
  updateUserSettings,
} from './user.service.js';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const getMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const profile = await getMyProfile(getAuthenticatedUserId(req));
  res.status(200).json({ success: true, data: profile });
});

export const updateMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const profile = await updateMyProfile(getAuthenticatedUserId(req), req.body);
  res.status(200).json({ success: true, data: profile });
});

export const getSettingsHandler = asyncHandler(async (req: Request, res: Response) => {
  const settings = await getUserSettings(getAuthenticatedUserId(req));
  res.status(200).json({ success: true, data: settings });
});

export const updateSettingsHandler = asyncHandler(async (req: Request, res: Response) => {
  const settings = await updateUserSettings(getAuthenticatedUserId(req), req.body);
  res.status(200).json({ success: true, data: settings });
});
