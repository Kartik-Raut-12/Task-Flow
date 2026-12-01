import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { suggestTaskDetails } from './ai.service.js';

export const suggestTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const suggestion = await suggestTaskDetails(req.body.input);
  res.status(200).json({ success: true, data: suggestion });
});
