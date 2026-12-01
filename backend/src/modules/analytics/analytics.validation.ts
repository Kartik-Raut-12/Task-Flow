import { z } from 'zod';

export const weeklyAnalyticsQuerySchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must use YYYY-MM-DD format')
    .optional(),
});

export const productivityAnalyticsQuerySchema = z.object({
  range: z.enum(['7d', '30d']).default('7d'),
});
