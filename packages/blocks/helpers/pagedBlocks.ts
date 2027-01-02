import { flattenToAppURL } from '@plone/helpers';
import { PLATE_TYPE } from '@plone/plate/constants';
import type {
  Brain,
  Content,
  ListingPagination,
  QuerystringParameter,
  QuerystringSearchResponse,
} from '@plone/types';
import {
  getCurrentPage,
  getListingBatch,
  getPageKey,
  getPageSize,
  getVisibleTotal,
} from '../Listing/pagination';

/**
 * The arguments the root loader gives to its `rootContentSubRequest`
 * utilities, the ones the loaders of the blocks with results use.
 */
export interface LoadPagedBlocksArgs {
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

/** The blocks that show pages of results, each with its page parameter. */
const PAGED_BLOCKS = ['listing', 'search'];

type BlockNode = Record<string, unknown>;

/**
 * Finds the blocks with results at any depth, with their ids: as top-level
 * blocks (the key in `blocks`), and as Plone blocks inside the editor's value
 * or container blocks (their `id`).
 */
function findBlocks(
  value: unknown,
  key?: string,
): Array<{ id: string; block: BlockNode }> {
  if (Array.isArray(value)) {
    return value.flatMap((item) => findBlocks(item));
  }
  if (!value || typeof value !== 'object') return [];
  const node = value as BlockNode;
  const nested = Object.entries(node).flatMap(([childKey, child]) =>
    findBlocks(child, childKey),
  );
  if (!PAGED_BLOCKS.includes(node['@type'] as string)) return nested;
  const id = typeof node.id === 'string' ? node.id : (key ?? '');
  return [{ id, block: node }, ...nested];
}

/**
 * The blocks with results that the page renders: the ones in its Plate
 * regions, such as `main`, or in its blocks before it had any. `several` is
 * whether the page has more than one of them, of any type: their parameters
 * in the address then have the id of their block.
 *
 * A block without an id, such as a node that the editor didn't give one, gets
 * its position on the page instead, so its parameters and its anchor are its
 * own.
 *
 * The CMS UI views (`@@edit`, `@@add`, ...) have none: they share this content
 * with their forms, which would save the results. The editor previews them.
 */
export function findPagedBlocks<T>(
  { content, request }: Pick<LoadPagedBlocksArgs, 'content' | 'request'>,
  type: string,
): { blocks: Array<{ id: string; block: T }>; several: boolean } {
  const { pathname } = new URL(request.url);
  if (pathname.split('/').some((segment) => segment.startsWith('@@'))) {
    return { blocks: [], several: false };
  }
  const blocks = (content.blocks ?? {}) as Record<string, unknown>;
  const regions = Object.values(blocks).filter(
    (block) =>
      !!block &&
      typeof block === 'object' &&
      (block as BlockNode)['@type'] === PLATE_TYPE,
  );
  const found = findBlocks(regions.length ? regions : blocks).map(
    ({ id, block }, index) => ({ id: id || String(index + 1), block }),
  );
  return {
    blocks: found
      .filter(({ block }) => block['@type'] === type)
      .map(({ id, block }) => ({ id, block: block as T })),
    several: found.length > 1,
  };
}

/** The parameters in the address of the page, without the router's own. */
export function getPageSearch(request: Request) {
  const search = new URL(request.url).searchParams;
  search.delete('_routes');
  return search;
}

/**
 * Searches the page of a block's results that the address asks for. A page
 * past the last one, from an old link, gives the last page.
 */
export async function searchBlockPage(
  { cli, content, request, path }: LoadPagedBlocksArgs,
  {
    id,
    several,
    querystring,
    search = getPageSearch(request),
  }: {
    id: string;
    several: boolean;
    querystring: QuerystringParameter;
    /** The parameters that the links to the other pages keep. */
    search?: URLSearchParams;
  },
): Promise<{ items: Brain[]; pagination: ListingPagination }> {
  const pageKey = getPageKey(id, several);
  const pageSize = getPageSize(querystring);
  const searchPage = (page: number) =>
    cli.querystringSearch({
      ...querystring,
      ...getListingBatch(querystring, page),
      // Searching in the page leaves the page out of its own results.
      path: content['@id'],
      post: true,
    });

  let page = getCurrentPage(search, pageKey);
  let results = await searchPage(page);
  let total = getVisibleTotal(results.data.items_total, querystring);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (page > lastPage && total > 0) {
    page = lastPage;
    results = await searchPage(page);
    total = getVisibleTotal(results.data.items_total, querystring);
  }
  return {
    items: flattenToAppURL(results.data).items,
    pagination: {
      page,
      total,
      pageSize,
      pageKey,
      // The page's path: the request's has a `.data` suffix when the app
      // navigates.
      path,
      search: search.toString(),
      blockId: id,
    },
  };
}
