import { z } from 'zod';

const nullableDateSchema = z
  .union([z.string().datetime({ offset: true }), z.string().datetime(), z.null()])
  .transform((val) => (val ? new Date(val) : null));

export const taskIdParamsSchema = z.object({
  id: z.string().uuid('Invalid task ID'),
});

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be <= 200 characters'),
    description: z.string().trim().max(5000).nullable().optional(),
    rawInput: z.string().trim().max(500).nullable().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
    status: z.enum(['PENDING', 'IN_PROGRESS']).default('PENDING'),
    dueDate: nullableDateSchema.optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
    status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).optional(),
    dueDate: nullableDateSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listTasksQuerySchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  search: z.string().trim().max(200).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'dueDate', 'priority']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
