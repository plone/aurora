/**
 * The server-only configuration of the blocks.
 */
import type { ConfigType } from '@plone/registry';
import { loadListings } from '../Listing/loadListings';
import { migrateLegacyListingQuery } from '../Listing/querystring';

export default function install(config: ConfigType) {
  // The results of the listing blocks, rendered on the server.
  config.registerUtility({
    name: 'ListingBlocksContentLoading',
    type: 'rootContentSubRequest',
    method: loadListings,
  });

  // Listing blocks saved before Volto had block schemas keep their query in
  // the block. The page migrated from Volto's blocks gets it in
  // `querystring`, where the editor's query widget reads it.
  config.registerUtility({
    name: 'somersaultMigrationLegacyListingQuery',
    type: 'somersaultMigration',
    method: ({ value }: { value: unknown[] }) =>
      migrateLegacyListingQuery(value),
  });

  return config;
}
