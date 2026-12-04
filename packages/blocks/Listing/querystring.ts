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
  const { query, sort_on, sort_order, b_size, limit, depth } = block;
  return { query, sort_on, sort_order, b_size, limit, depth };
}
