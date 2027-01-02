import { describe, expect, it, vi } from 'vitest';
import type { ConfigType } from '@plone/registry';
import install from './server';
import { loadListings } from '../Listing/loadListings';
import { loadSearchBlocks } from '../Search/loadSearchBlocks';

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

  it('loads the results of the search blocks, and migrates them', () => {
    const registerUtility = vi.fn();

    install({ registerUtility } as unknown as ConfigType);

    expect(registerUtility).toHaveBeenCalledWith({
      name: 'SearchBlocksContentLoading',
      type: 'rootContentSubRequest',
      method: loadSearchBlocks,
    });
    const migration = registerUtility.mock.calls
      .map(([utility]) => utility)
      .find(({ name }) => name === 'somersaultMigrationSearchBlocks');
    expect(migration.type).toBe('somersaultMigration');
    expect(
      migration.method({
        value: [
          { type: 'ploneBlock', '@type': 'search', query: { query: [] } },
        ],
      }),
    ).toEqual([
      { type: 'ploneBlock', '@type': 'search', querystring: { query: [] } },
    ]);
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
