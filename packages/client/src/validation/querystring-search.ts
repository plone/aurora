import { z } from 'zod';

const query = z.object({
  i: z.string(),
  o: z.string(),
  v: z.union([z.string(), z.array(z.string())]),
});

// Volto stores the batch and limit numbers either as strings or as numbers.
const numeric = z.union([z.string(), z.number()]);

export const querystringSearchDataSchema = z.object({
  path: z.string().optional(),
  b_start: numeric.optional(),
  b_size: numeric.optional(),
  limit: numeric.optional(),
  sort_on: z.string().optional(),
  sort_order: z.string().optional(),
  fullobjects: z.boolean().optional(),
  metadata_fields: z.union([z.string(), z.array(z.string())]).optional(),
  query: z.array(query),
  post: z.boolean().optional(),
});
