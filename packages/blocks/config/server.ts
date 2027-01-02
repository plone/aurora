/**
 * The server-only configuration of the blocks.
 */
import type { ConfigType } from '@plone/registry';
import { loadListings } from '../Listing/loadListings';
import { migrateLegacyListingQuery } from '../Listing/querystring';
import { loadSearchBlocks } from '../Search/loadSearchBlocks';
import { migrateSearchBlocks } from '../Search/migration';

export default function install(config: ConfigType) {
  // The results of the listing blocks, rendered on the server.
  config.registerUtility({
    name: 'ListingBlocksContentLoading',
    type: 'rootContentSubRequest',
    method: loadListings,
  });

  // The results and the filters of the search blocks.
  config.registerUtility({
    name: 'SearchBlocksContentLoading',
    type: 'rootContentSubRequest',
    method: loadSearchBlocks,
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

  // The search blocks of Volto, with the data in the shape of Plone Aurora.
  config.registerUtility({
    name: 'somersaultMigrationSearchBlocks',
    type: 'somersaultMigration',
    method: ({ value }: { value: unknown[] }) => migrateSearchBlocks(value),
  });

  return config;
}
