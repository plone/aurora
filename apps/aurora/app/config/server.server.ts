/**
 * This is the server side config entry point
 */
import config from '@plone/registry';
import PloneClient from '@plone/client';
import { flattenToAppURL } from '@plone/helpers';
// eslint-disable-next-line import/no-unresolved
import applyAddonConfiguration from '../../.plone/registry.loader';
// eslint-disable-next-line import/no-unresolved
import applyServerAddonConfiguration from '../../.plone/registry.loader.server';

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
 * Finds the listing blocks with a query, at any depth: as top-level blocks,
 * and as Plone blocks inside the editor's value or container blocks.
 */
function findListingBlocks(value: unknown): ListingBlockFormData[] {
  if (Array.isArray(value)) return value.flatMap(findListingBlocks);
  if (!value || typeof value !== 'object') return [];
  const node = value as Record<string, unknown>;
  const nested = Object.values(node).flatMap(findListingBlocks);
  const block = node as unknown as ListingBlockFormData;
  return block['@type'] === 'listing' && block.querystring?.query?.length
    ? [block, ...nested]
    : nested;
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
      const listingBlocks = findListingBlocks(args.content.blocks);
      await Promise.all(
        listingBlocks.map(async (block) => {
          try {
            const results = await args.cli.querystringSearch({
              ...block.querystring!,
              // Searching in the page leaves the page out of its own listing.
              path: args.content['@id'],
              post: true,
            });
            block.items = flattenToAppURL(results.data).items;
          } catch {
            // A broken query empties its listing instead of failing the page.
            block.items = [];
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
