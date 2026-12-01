import { z } from 'zod';

export const suggestTaskSchema = z
  .object({
    input: z
      .string()
      .trim()
      .min(3, 'Provide at least 3 characters to generate a suggestion')
      .max(500, 'Input must be 500 characters or fewer'),
  })
  .strict();
