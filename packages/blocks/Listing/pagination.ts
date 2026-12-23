import config from '@plone/registry';
import type { QuerystringParameter } from '@plone/types';

/** Volto's page size, for listings without one and sites without a setting. */
export const DEFAULT_PAGE_SIZE = 25;

/**
 * The number of items in a page of a listing: its "Paginate every"
 * (`b_size`), or the site's `defaultPageSize`.
 */
export function getPageSize(querystring?: QuerystringParameter): number {
  const size = Number(querystring?.b_size);
  if (Number.isInteger(size) && size > 0) return size;
  const fallback = Number(config.settings?.defaultPageSize);
  return Number.isInteger(fallback) && fallback > 0
    ? fallback
    : DEFAULT_PAGE_SIZE;
}

/**
 * A count from a block's settings, which can be stored as a string or a
 * float: a whole number, or 0 for anything else.
 */
function toCount(value: unknown): number {
  if (typeof value === 'string' && value.trim() === '') return 0;
  const count = Math.trunc(Number(value));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

/** The number of results a listing skips before its first item. */
export function getOffset(querystring?: QuerystringParameter): number {
  return toCount(querystring?.offset);
}

/**
 * The batch of a page of a listing: its size, the index of its first
 * result, and the limit of the search.
 *
 * The offset moves every page: `b_start` is `offset + (page - 1) * size`.
 * The search finds the results the offset skips too, so a limit grows by
 * the offset, and the listing still shows as many items as its limit. A
 * limit of 0, or none, means no limit, as in `plone.app.querystring`.
 */
export function getListingBatch(
  querystring: QuerystringParameter | undefined,
  page: number,
): { b_size: number; b_start: number; limit?: number } {
  const size = getPageSize(querystring);
  const offset = getOffset(querystring);
  const limit = toCount(querystring?.limit);
  return {
    b_size: size,
    b_start: offset + (page - 1) * size,
    ...(offset && limit && { limit: offset + limit }),
  };
}

/**
 * The search of the editor's preview of a page of a listing. The query
 * widget counts the results with the search of the first page, so both
 * share one request. The first result of the query has no `b_start`.
 */
export function getPreviewSearch(
  querystring: QuerystringParameter,
  page: number,
): QuerystringParameter {
  const { b_start, ...batch } = getListingBatch(querystring, page);
  return { ...querystring, ...batch, b_start: b_start || undefined };
}

/**
 * The number of results a listing can show. The search counts the results
 * the offset skips in its `items_total`, but the listing never shows them.
 */
export function getVisibleTotal(
  total: number,
  querystring?: QuerystringParameter,
): number {
  return Math.max(0, total - getOffset(querystring));
}

/**
 * The URL parameter with the page of a listing, the same as Volto's, so
 * links to the pages of a site keep working: `page`, or `page_<block id>`
 * when the page has several listings.
 */
export function getPageKey(blockId: string, severalListings: boolean) {
  if (!severalListings) return 'page';
  return `page-${blockId}`
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^\w]+/g, '');
}

/** The page of a listing in the URL, starting from 1. */
export function getCurrentPage(search: URLSearchParams, pageKey: string) {
  const page = Number(search.get(pageKey));
  return Number.isInteger(page) && page > 1 ? page : 1;
}

/**
 * The address of a page of a listing: the same page with the other
 * parameters kept, and the anchor of the listing, to scroll to it. The
 * first page has no parameter.
 */
export function getPageHref({
  path,
  search,
  pageKey,
  page,
  anchor,
}: {
  path: string;
  search: string;
  pageKey: string;
  page: number;
  anchor: string;
}) {
  const params = new URLSearchParams(search);
  if (page > 1) {
    params.set(pageKey, String(page));
  } else {
    params.delete(pageKey);
  }
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}#${anchor}`;
}
