import type { ListingBlockFormData, QuerystringParameter } from '@plone/types';

/**
 * The query of a listing block. Listing blocks saved before Volto had block
 * schemas keep it in the block itself instead of in `querystring`.
 */
export function getQuerystring(
  block: ListingBlockFormData,
): QuerystringParameter | undefined {
  if (block.querystring) return block.querystring;
  if (!Array.isArray(block.query)) return undefined;
  const { query, sort_on, sort_order, b_size, limit, offset, depth } = block;
  return { query, sort_on, sort_order, b_size, limit, offset, depth };
}

const LEGACY_KEYS = [
  'query',
  'sort_on',
  'sort_order',
  'b_size',
  'limit',
  'offset',
  'depth',
] as const;

/**
 * Moves the query of the listing blocks saved before Volto had block schemas
 * into `querystring`, where the editor's query widget reads and changes it.
 * Leaves the other nodes as they are.
 */
export function migrateLegacyListingQuery<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((node) => migrateLegacyListingQuery(node)) as T;
  }
  if (!value || typeof value !== 'object') return value;
  const node = value as Record<string, unknown>;
  const migrated: Record<string, unknown> = Array.isArray(node.children)
    ? { ...node, children: migrateLegacyListingQuery(node.children) }
    : node;
  if (
    node['@type'] !== 'listing' ||
    node.querystring ||
    !Array.isArray(node.query)
  ) {
    return migrated as T;
  }
  const querystring = Object.fromEntries(
    LEGACY_KEYS.filter((key) => node[key] !== undefined).map((key) => [
      key,
      node[key],
    ]),
  );
  const rest = Object.fromEntries(
    Object.entries(migrated).filter(
      ([key]) => !(LEGACY_KEYS as readonly string[]).includes(key),
    ),
  );
  return { ...rest, querystring } as T;
}
