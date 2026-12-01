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
      const listingBlocks: { id: string; block: ListingBlockFormData }[] =
        Object.entries(args.content.blocks ?? {})
          .filter(([, block]) => block['@type'] === 'listing')
          .map(([id, block]) => ({ id, block: block as ListingBlockFormData }));
      for (let i = 0; i < listingBlocks.length; i++) {
        const { id, block } = listingBlocks[i];
        if (block.querystring) {
          const results = await args.cli.querystringSearch(block.querystring);
          const flattened = flattenToAppURL(
            results?.data ?? { items: [], items_total: 0 },
          );
          args.content.blocks[id].items = flattened.items;
        }
      }
    },
  });

  installMigrations();

  config.settings.defaultLanguage = 'en';
  config.settings.supportedLanguages = ['en'];

  applyAddonConfiguration(config);
  applyServerAddonConfiguration(config);

  return config;
}
