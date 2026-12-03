import { flattenToAppURL } from '@plone/helpers';
import { MAIN_REGION } from '@plone/plate/constants';
import type {
  Content,
  ListingBlockFormData,
  QuerystringParameter,
  QuerystringSearchResponse,
} from '@plone/types';
import { getCurrentPage, getPageKey, getPageSize } from './pagination';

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
 * The query of a listing block. Listing blocks saved before Volto had block
 * schemas keep it in the block itself instead of in `querystring`.
 */
function getQuerystring(
  block: ListingBlockFormData,
): QuerystringParameter | undefined {
  if (block.querystring) return block.querystring;
  if (!Array.isArray(block.query)) return undefined;
  const { query, sort_on, sort_order, b_size, limit, depth } = block;
  return { query, sort_on, sort_order, b_size, limit, depth };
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
  // The page renders its `main` region, or its blocks before it had one.
  const blocks = args.content.blocks as Record<string, unknown> | undefined;
  const listings = findListingBlocks(blocks?.[MAIN_REGION] ?? blocks);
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
        const page = getCurrentPage(search, pageKey);
        try {
          const results = await args.cli.querystringSearch({
            ...querystring!,
            b_size: pageSize,
            b_start: (page - 1) * pageSize,
            // Searching in the page leaves the page out of its own listing.
            path: args.content['@id'],
            post: true,
          });
          block.items = flattenToAppURL(results.data).items;
          block.pagination = {
            page,
            total: results.data.items_total,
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
