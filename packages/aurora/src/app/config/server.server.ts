/**
 * This is the server side config entry point
 */
import config from '@plone/registry';
import PloneClient from '@plone/client';
import { flattenToAppURL } from '@plone/helpers';
import { MAIN_REGION } from '@plone/plate/constants';
import {
  getCurrentPage,
  getPageKey,
  getPageSize,
} from '@plone/blocks/Listing/pagination';
import applyAddonConfiguration from '@plone/registry/addons-loader';
import applyServerAddonConfiguration from '@plone/registry/addons-loader-server';

import type { ContentExpander, ListingBlockFormData } from '@plone/types';
import type { LoaderUtilityArgs } from './types';
import installMigrations from './server/migrations.server';

/**
 * The components that the main content request expands by default. Add-ons
 * can add to, change, or remove them through `config.settings.apiExpanders`.
 */
export const defaultApiExpanders: ContentExpander[] = [
  // `translations` gives the LanguageSwitcher the page's translations to
  // link to; a site without plone.app.multilingual ignores it.
  {
    match: '',
    expand: ['navroot', 'breadcrumbs', 'navigation', 'actions', 'translations'],
  },
  { match: '', expand: ['types'], authenticated: true },
];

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

export default function install() {
  config.settings.apiPath =
    process.env.PLONE_API_PATH || 'http://localhost:8080/Plone';

  config.settings.apiExpanders = [...defaultApiExpanders];

  config.registerUtility({
    name: 'ploneClient',
    type: 'client',
    method: () => PloneClient,
  });

  config.registerUtility({
    name: 'ListingBlocksContentLoading',
    type: 'rootContentSubRequest',
    method: async (args: LoaderUtilityArgs) => {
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
          .filter(({ block }) => block.querystring?.query?.length)
          .map(async ({ id, block }) => {
            const pageKey = getPageKey(id, listings.length > 1);
            const pageSize = getPageSize(block.querystring);
            const page = getCurrentPage(search, pageKey);
            try {
              const results = await args.cli.querystringSearch({
                ...block.querystring!,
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
    },
  });

  installMigrations();

  config.settings.defaultLanguage = 'en';
  config.settings.supportedLanguages = ['en'];

  applyAddonConfiguration(config);
  applyServerAddonConfiguration(config);

  return config;
}
