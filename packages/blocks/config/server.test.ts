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
});
