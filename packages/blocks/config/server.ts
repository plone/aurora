/**
 * The server-only configuration of the blocks.
 */
import type { ConfigType } from '@plone/registry';
import { loadListings } from '../Listing/loadListings';

export default function install(config: ConfigType) {
  // The results of the listing blocks, rendered on the server.
  config.registerUtility({
    name: 'ListingBlocksContentLoading',
    type: 'rootContentSubRequest',
    method: loadListings,
  });

  return config;
}
