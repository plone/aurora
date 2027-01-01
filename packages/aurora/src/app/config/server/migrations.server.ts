import config from '@plone/registry';
import { migrateContent } from './content-migrations.server';
import installBlockMigrations from './migrations/blocks.server';
import installContentMigrations from './migrations/content.server';
import installValueMigrations from './migrations/value.server';

/** Registers the migrations, in the order they run. */
export default function install() {
  // For content that doesn't come from the middleware, such as an old version
  // of a page: a route of another package can't import from this one.
  config.registerUtility({
    name: 'default',
    type: 'migrateContent',
    method: migrateContent,
  });

  installContentMigrations();
  installBlockMigrations();
  installValueMigrations();
}
