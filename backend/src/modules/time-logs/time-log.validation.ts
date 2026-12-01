import { z } from 'zod';

const dateOrIsoSchema = z.string().trim().min(1);
const isoDateTimeSchema = z
  .union([z.string().datetime({ offset: true }), z.string().datetime()])
  .transform((val) => new Date(val));

export const timeLogIdParamsSchema = z.object({
  id: z.string().uuid('Invalid time log ID'),
});

export const listTimeLogsQuerySchema = z.object({
  taskId: z.string().uuid('Invalid taskId').optional(),
  from: dateOrIsoSchema.optional(),
  to: dateOrIsoSchema.optional(),
  includeActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateTimeLogSchema = z
  .object({
    startedAt: isoDateTimeSchema.optional(),
    endedAt: isoDateTimeSchema.optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
