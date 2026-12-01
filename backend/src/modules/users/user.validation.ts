import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name cannot be empty').max(100).nullable().optional(),
    avatarUrl: z.string().trim().url('Avatar URL must be a valid URL').max(500).nullable().optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    timezone: z.string().trim().min(1).max(100).optional(),
    dailyGoalMinutes: z.number().int().min(15).max(1440).optional(),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
    inAppReminders: z.boolean().optional(),
  })
  .strict();
