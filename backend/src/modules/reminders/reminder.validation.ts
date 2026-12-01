import { z } from 'zod';

const isoDateTimeSchema = z
  .union([z.string().datetime({ offset: true }), z.string().datetime()])
  .transform((val) => new Date(val));

export const reminderIdParamsSchema = z.object({
  id: z.string().uuid('Invalid reminder ID'),
});

export const createReminderSchema = z
  .object({
    taskId: z.string().uuid('Invalid taskId'),
    remindAt: isoDateTimeSchema,
    message: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export const updateReminderSchema = z
  .object({
    remindAt: isoDateTimeSchema.optional(),
    message: z.string().trim().max(300).nullable().optional(),
    status: z.enum(['PENDING', 'DISMISSED']).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listRemindersQuerySchema = z.object({
  status: z.enum(['PENDING', 'TRIGGERED', 'DISMISSED']).optional(),
  taskId: z.string().uuid('Invalid taskId').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
