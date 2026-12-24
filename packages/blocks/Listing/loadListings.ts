import { flattenToAppURL } from '@plone/helpers';
import { PLATE_TYPE } from '@plone/plate/constants';
import type {
  Content,
  ListingBlockFormData,
  QuerystringParameter,
  QuerystringSearchResponse,
} from '@plone/types';
import {
  getCurrentPage,
  getListingBatch,
  getPageKey,
  getPageSize,
  getVisibleTotal,
} from './pagination';
import { getQuerystring } from './querystring';

/**
 * The arguments the root loader gives to its `rootContentSubRequest`
 * utilities, the ones this loader uses.
 */
export interface LoadListingsArgs {
  cli: {
    querystringSearch: (
      args: QuerystringParameter & { path?: string },
    ) => Promise<{ data: QuerystringSearchResponse }>;
  };
  content: Content;
  request: Request;
  /** The content path of the request. */
  path: string;
}

/**
 * Finds the listing blocks at any depth, with their ids: as top-level blocks
 * (the key in `blocks`), and as Plone blocks inside the editor's value or
 * container blocks (their `id`).
 */
function findListingBlocks(
  value: unknown,
  key?: string,
): Array<{ id: string; block: ListingBlockFormData }> {
  if (Array.isArray(value)) {
    return value.flatMap((item) => findListingBlocks(item));
  }
  if (!value || typeof value !== 'object') return [];
  const node = value as Record<string, unknown>;
  const nested = Object.entries(node).flatMap(([childKey, child]) =>
    findListingBlocks(child, childKey),
  );
  if (node['@type'] !== 'listing') return nested;
  const id = typeof node.id === 'string' ? node.id : (key ?? '');
  return [{ id, block: node as unknown as ListingBlockFormData }, ...nested];
}

/**
 * The listing blocks that the page renders: the ones in its Plate regions,
 * such as `main`, or in its blocks before it had any.
 *
 * A listing without an id, such as a node that the editor didn't give one,
 * gets its position on the page instead, so its page parameter and its
 * anchor are its own.
 */
function findRenderedListings(content: Content) {
  const blocks = (content.blocks ?? {}) as Record<string, unknown>;
  const regions = Object.values(blocks).filter(
    (block) =>
      !!block &&
      typeof block === 'object' &&
      (block as Record<string, unknown>)['@type'] === PLATE_TYPE,
  );
  const listings = findListingBlocks(regions.length ? regions : blocks);
  return listings.map(({ id, block }, index) => ({
    id: id || String(index + 1),
    block,
  }));
}

/**
 * Fills in the results of the listing blocks of the content, for the page
 * in the URL, so the server renders them. Registered as a
 * `rootContentSubRequest` utility.
 */
export async function loadListings(args: LoadListingsArgs) {
  // The CMS UI views (`@@edit`, `@@add`, ...) share this content with
  // their forms, which would save the items. The editor previews them.
  const { pathname } = new URL(args.request.url);
  if (pathname.split('/').some((segment) => segment.startsWith('@@'))) {
    return;
  }
  const listings = findRenderedListings(args.content);
  const search = new URL(args.request.url).searchParams;
  search.delete('_routes');
  await Promise.all(
    listings
      .map(({ id, block }) => ({
        id,
        block,
        querystring: getQuerystring(block),
      }))
      .filter(({ querystring }) => querystring?.query?.length)
      .map(async ({ id, block, querystring }) => {
        const pageKey = getPageKey(id, listings.length > 1);
        const pageSize = getPageSize(querystring);
        const requestedPage = getCurrentPage(search, pageKey);
        const searchPage = (page: number) =>
          args.cli.querystringSearch({
            ...querystring!,
            ...getListingBatch(querystring, page),
            // Searching in the page leaves the page out of its own listing.
            path: args.content['@id'],
            post: true,
          });
        try {
          let page = requestedPage;
          let results = await searchPage(page);
          // A page past the last one, from an old link, shows the last page.
          let total = getVisibleTotal(results.data.items_total, querystring);
          const lastPage = Math.max(1, Math.ceil(total / pageSize));
          if (page > lastPage && total > 0) {
            page = lastPage;
            results = await searchPage(page);
            total = getVisibleTotal(results.data.items_total, querystring);
          }
          block.items = flattenToAppURL(results.data).items;
          block.pagination = {
            page,
            total,
            pageSize,
            pageKey,
            // The page's path: the request's has a `.data` suffix when
            // the app navigates.
            path: args.path,
            search: search.toString(),
            blockId: id,
          };
        } catch {
          // A broken query empties its listing instead of failing the page.
          block.items = [];
          delete block.pagination;
        }
      }),
  );
}
