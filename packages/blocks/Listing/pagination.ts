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

/**
 * The pages to link to: the first and the last, and the ones around the
 * current page, with `null` for the gaps between them.
 */
export function getPageNumbers(current: number, total: number) {
  const pages: Array<number | null> = [];
  for (let page = 1; page <= total; page++) {
    const near = Math.abs(page - current) <= 1;
    if (page === 1 || page === total || near) {
      pages.push(page);
    } else if (pages[pages.length - 1] !== null) {
      pages.push(null);
    }
  }
  return pages;
}
