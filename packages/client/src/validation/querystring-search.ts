import { z } from 'zod';

const query = z.object({
  i: z.string(),
  o: z.string(),
  v: z.union([z.string(), z.array(z.string())]),
});

// Blocks store the batching options as numbers, the REST API takes strings.
const numberOrString = z.union([z.string(), z.number()]).transform(String);

export const querystringSearchDataSchema = z.object({
  b_start: numberOrString.optional(),
  b_size: numberOrString.optional(),
  limit: numberOrString.optional(),
  sort_on: z.string().optional(),
  // Volto stores `true` for a reversed sort order.
  sort_order: z
    .union([z.string(), z.boolean()])
    .transform((value) =>
      typeof value === 'boolean' ? (value ? 'descending' : 'ascending') : value,
    )
    .optional(),
  fullobjects: z.boolean().optional(),
  query: z.array(query),
  post: z.boolean().optional(),
  // Search in this content object, which leaves it out of the results.
  path: z.string().optional(),
});
