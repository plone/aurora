/**
 * This is the server side config entry point
 */
import config from '@plone/registry';
import PloneClient from '@plone/client';
import applyAddonConfiguration from '@plone/registry/addons-loader';
import applyServerAddonConfiguration from '@plone/registry/addons-loader-server';

import type { ContentExpander } from '@plone/types';
import installMigrations from './server/migrations.server';
import { migrateContent } from './server/content-migrations.server';
import { loadListingBlocks } from './server/listing.server';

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
    method: loadListingBlocks,
  });

  installMigrations();

  // Lets the add-ons normalize content that does not come from the content
  // request, such as the blocks a content type's schema gives a new item.
  config.registerUtility({
    name: 'default',
    type: 'contentNormalizer',
    method: migrateContent,
  });

  config.settings.defaultLanguage = 'en';
  config.settings.supportedLanguages = ['en'];

  applyAddonConfiguration(config);
  applyServerAddonConfiguration(config);

  return config;
}
