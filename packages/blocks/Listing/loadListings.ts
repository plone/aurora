import type { ListingBlockFormData } from '@plone/types';
import {
  findPagedBlocks,
  searchBlockPage,
  type LoadPagedBlocksArgs,
} from '../helpers/pagedBlocks';
import { getQuerystring } from './querystring';

export type LoadListingsArgs = LoadPagedBlocksArgs;

/**
 * Fills in the results of the listing blocks of the content, for the page
 * in the URL, so the server renders them. Registered as a
 * `rootContentSubRequest` utility.
 */
export async function loadListings(args: LoadListingsArgs) {
  const { blocks, several } = findPagedBlocks<ListingBlockFormData>(
    args,
    'listing',
  );
  await Promise.all(
    blocks.map(async ({ id, block }) => {
      const querystring = getQuerystring(block);
      if (!querystring?.query?.length) return;
      try {
        Object.assign(
          block,
          await searchBlockPage(args, { id, several, querystring }),
        );
      } catch {
        // A broken query empties its listing instead of failing the page.
        block.items = [];
        delete block.pagination;
      }
    }),
  );
}
