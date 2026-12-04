import { describe, expect, it, vi } from 'vitest';
import type { ConfigType } from '@plone/registry';
import install from './server';
import { loadListings } from '../Listing/loadListings';

describe('blocks server configuration', () => {
  it('loads the results of the listing blocks for the root loader', () => {
    const registerUtility = vi.fn();

    install({ registerUtility } as unknown as ConfigType);

    expect(registerUtility).toHaveBeenCalledWith({
      name: 'ListingBlocksContentLoading',
      type: 'rootContentSubRequest',
      method: loadListings,
    });
  });

  it('moves the query of old Volto listings into `querystring`', () => {
    const registerUtility = vi.fn();

    install({ registerUtility } as unknown as ConfigType);

    const migration = registerUtility.mock.calls
      .map(([utility]) => utility)
      .find(({ type }) => type === 'somersaultMigration');
    expect(migration.name).toBe('somersaultMigrationLegacyListingQuery');
    expect(
      migration.method({
        value: [
          { type: 'ploneBlock', '@type': 'listing', query: [], b_size: 5 },
        ],
      }),
    ).toEqual([
      {
        type: 'ploneBlock',
        '@type': 'listing',
        querystring: { query: [], b_size: 5 },
      },
    ]);
  });
});
