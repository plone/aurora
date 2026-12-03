import { flattenToAppURL, PLONE_BLOCK_TYPE } from '@plone/helpers';
import { PLATE_TYPE } from '@plone/plate/constants';
import type {
  Content,
  ListingBlockFormData,
  QuerystringParameter,
} from '@plone/types';
import type PloneClient from '@plone/client';
import type { LoaderUtilityArgs } from '../types';

type QuerystringSearchArgs = Parameters<PloneClient['querystringSearch']>[0];

/** The batch size of a listing without one, as in Volto. */
export const DEFAULT_LISTING_PAGE_SIZE = 25;

type PlateNode = Record<string, unknown> & { children?: unknown[] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const collectListingNodes = (
  nodes: unknown[],
  found: ListingBlockFormData[],
) => {
  for (const node of nodes) {
    if (!isObject(node)) continue;
    const element = node as PlateNode;
    if (element.type === PLONE_BLOCK_TYPE && element['@type'] === 'listing') {
      found.push(element as unknown as ListingBlockFormData);
    }
    if (Array.isArray(element.children)) {
      collectListingNodes(element.children, found);
    }
  }
};

/**
 * The listing blocks that the page renders: the `plone-block` nodes of
 * `@type` `listing` in the Plate regions of the content, at any depth.
 *
 * `migrateContent` builds the `main` region from the blocks that Volto
 * saves, copying each block, so the top-level `blocks` are never rendered.
 */
export const findListingBlocks = (content: Content) => {
  const found: ListingBlockFormData[] = [];
  for (const block of Object.values(content.blocks ?? {})) {
    if (
      isObject(block) &&
      block['@type'] === PLATE_TYPE &&
      Array.isArray(block.value)
    ) {
      collectListingNodes(block.value, found);
    }
  }
  return found;
};

/**
 * The query of a listing block, as Volto sends it, or `undefined` if the
 * block has no criteria.
 *
 * Listing blocks saved before Volto had block schemas keep the query in the
 * block itself instead of in `querystring`.
 */
export const getListingQuery = (
  block: ListingBlockFormData,
): Omit<QuerystringSearchArgs, 'path'> | undefined => {
  const querystring = (block.querystring ?? block) as QuerystringParameter;
  if (!Array.isArray(querystring.query) || querystring.query.length === 0) {
    return undefined;
  }

  const { depth, sort_on, sort_order, limit } = querystring;
  const query =
    depth != null && depth !== ''
      ? querystring.query.map((criterion) =>
          criterion.i === 'path'
            ? { ...criterion, v: `${criterion.v}::${depth}` }
            : criterion,
        )
      : querystring.query;

  return {
    query,
    b_size: querystring.b_size || DEFAULT_LISTING_PAGE_SIZE,
    ...(sort_on && { sort_on }),
    ...(typeof sort_order === 'boolean'
      ? { sort_order: sort_order ? 'descending' : 'ascending' }
      : sort_order && { sort_order }),
    ...(limit != null && limit !== '' && { limit }),
  };
};

/**
 * Fills the `items` of each listing block of the content with the results
 * of its query, searching in the context of the page, as Volto does.
 *
 * A block without criteria keeps its items. A failed search empties the
 * block instead of failing the page.
 */
export const loadListingBlocks = async ({
  cli,
  content,
  path,
}: Pick<LoaderUtilityArgs, 'cli' | 'content' | 'path'>) => {
  await Promise.all(
    findListingBlocks(content).map(async (block) => {
      const query = getListingQuery(block);
      if (!query) return;
      try {
        const results = await cli.querystringSearch({ ...query, path });
        block.items = flattenToAppURL(results.data.items);
      } catch {
        block.items = [];
      }
    }),
  );
};
