import { z } from 'zod';

export const startTimerSchema = z
  .object({
    taskId: z.string().uuid('Invalid taskId'),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const stopTimerSchema = z
  .object({
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict();
