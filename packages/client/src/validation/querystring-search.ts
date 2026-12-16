import { z } from 'zod';

const query = z.object({
  i: z.string(),
  o: z.string(),
  v: z.union([z.string(), z.array(z.string())]),
});

// Blocks store the batching options as numbers, the REST API takes strings.
const numberOrString = z.union([z.string(), z.number()]).transform(String);

/**
 * Plone takes the depth of a path criterion in its value, as `path::depth`.
 * Blocks store it apart, in `depth`, as Volto does.
 */
const withPathDepth = (
  value: string | string[],
  depth: string | undefined,
): string | string[] => {
  if (depth === undefined) return value;
  const add = (path: string) =>
    path && !path.includes('::') ? `${path}::${depth}` : path;
  return Array.isArray(value) ? value.map(add) : add(value);
};

export const querystringSearchDataSchema = z
  .object({
    b_start: numberOrString.optional(),
    b_size: numberOrString.optional(),
    limit: numberOrString.optional(),
    sort_on: z.string().optional(),
    // Volto stores `true` for a reversed sort order.
    sort_order: z
      .union([z.string(), z.boolean()])
      .transform((value) =>
        typeof value === 'boolean'
          ? value
            ? 'descending'
            : 'ascending'
          : value,
      )
      .optional(),
    fullobjects: z.boolean().optional(),
    metadata_fields: z.union([z.string(), z.array(z.string())]).optional(),
    query: z.array(query),
    post: z.boolean().optional(),
    // Search in this content object, which leaves it out of the results.
    path: z.string().optional(),
    // How many levels below the path criteria to search.
    depth: z
      .union([z.string(), z.number(), z.null()])
      .transform((value) =>
        value === null || value === '' ? undefined : String(value),
      )
      .optional(),
  })
  .transform(({ depth, ...data }) => ({
    ...data,
    query: data.query.map((criterion) =>
      criterion.i === 'path'
        ? { ...criterion, v: withPathDepth(criterion.v, depth) }
        : criterion,
    ),
  }));
