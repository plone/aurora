import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import {
  getCurrentPage,
  getListingBatch,
  getOffset,
  getPageHref,
  getPageKey,
  getPageSize,
  getPreviewSearch,
  getVisibleTotal,
} from './pagination';

describe('getPageSize', () => {
  afterEach(() => {
    delete (config.settings as Record<string, unknown>).defaultPageSize;
  });

  it("takes the block's batch size, stored as a number or a string", () => {
    expect(getPageSize({ query: [], b_size: 10 })).toBe(10);
    expect(getPageSize({ query: [], b_size: '5' })).toBe(5);
  });

  it("falls back to the site's page size, then to Volto's 25", () => {
    expect(getPageSize({ query: [] })).toBe(25);
    expect(getPageSize({ query: [], b_size: '' })).toBe(25);
    config.settings.defaultPageSize = 12;
    expect(getPageSize({ query: [] })).toBe(12);
  });
});

describe('getPageKey', () => {
  it('is `page` for the only listing, as in Volto', () => {
    expect(getPageKey('a1b2', false)).toBe('page');
  });

  it('slugifies the block id like Volto, when there are several', () => {
    expect(getPageKey('Ab-12 c', true)).toBe('page_ab_12_c');
  });
});

describe('getCurrentPage', () => {
  it('reads the page, and starts from 1 for anything else', () => {
    const page = (search: string) =>
      getCurrentPage(new URLSearchParams(search), 'page');
    expect(page('page=3')).toBe(3);
    expect(page('')).toBe(1);
    expect(page('page=0')).toBe(1);
    expect(page('page=-2')).toBe(1);
    expect(page('page=abc')).toBe(1);
    expect(page('page=1.5')).toBe(1);
  });
});

describe('getPageHref', () => {
  const href = (search: string, page: number) =>
    getPageHref({ path: '/news', search, pageKey: 'page', page, anchor: 'l1' });

  it('keeps the other parameters and links to the listing', () => {
    expect(href('other=x', 2)).toBe('/news?other=x&page=2#l1');
    expect(href('page=2&other=x', 3)).toBe('/news?page=3&other=x#l1');
  });

  it('leaves the parameter out for the first page', () => {
    expect(href('page=2', 1)).toBe('/news#l1');
    expect(href('page=2&other=x', 1)).toBe('/news?other=x#l1');
  });
});

describe('getOffset', () => {
  it('reads the offset, stored as a number, a string or a float', () => {
    expect(getOffset({ query: [], offset: 3 })).toBe(3);
    expect(getOffset({ query: [], offset: '3' })).toBe(3);
    expect(getOffset({ query: [], offset: 3.7 })).toBe(3);
  });

  it('is 0 without a usable offset', () => {
    expect(getOffset()).toBe(0);
    expect(getOffset({ query: [] })).toBe(0);
    expect(getOffset({ query: [], offset: '' })).toBe(0);
    expect(getOffset({ query: [], offset: 'abc' })).toBe(0);
    expect(getOffset({ query: [], offset: -2 })).toBe(0);
  });
});

describe('getListingBatch', () => {
  it('starts each page after the offset', () => {
    expect(getListingBatch({ query: [], b_size: 10, offset: 3 }, 1)).toEqual({
      b_size: 10,
      b_start: 3,
    });
    expect(getListingBatch({ query: [], b_size: 10, offset: '3' }, 2)).toEqual({
      b_size: 10,
      b_start: 13,
    });
  });

  it('grows the limit by the offset, so the listing keeps its items', () => {
    expect(
      getListingBatch({ query: [], b_size: 10, offset: 3, limit: '10' }, 1),
    ).toEqual({ b_size: 10, b_start: 3, limit: 13 });
  });

  it('keeps a limit of 0 meaning no limit', () => {
    expect(
      getListingBatch({ query: [], b_size: 10, offset: 3, limit: 0 }, 1),
    ).toEqual({ b_size: 10, b_start: 3 });
  });

  it('pages as before without an offset', () => {
    expect(getListingBatch({ query: [], b_size: 10, limit: 5 }, 2)).toEqual({
      b_size: 10,
      b_start: 10,
    });
    expect(getListingBatch({ query: [] }, 1)).toEqual({
      b_size: 25,
      b_start: 0,
    });
  });
});

describe('getPreviewSearch', () => {
  it('leaves `b_start` out for the first result of the query', () => {
    expect(getPreviewSearch({ query: [], b_size: 10 }, 1)).toEqual({
      query: [],
      b_size: 10,
    });
  });

  it('starts after the offset, and keeps the query', () => {
    expect(
      getPreviewSearch({ query: [], sort_on: 'created', offset: 3 }, 2),
    ).toEqual({
      query: [],
      sort_on: 'created',
      offset: 3,
      b_size: 25,
      b_start: 28,
    });
  });
});

describe('getVisibleTotal', () => {
  it('leaves out the results the offset skips', () => {
    expect(getVisibleTotal(23, { query: [], offset: '3' })).toBe(20);
    expect(getVisibleTotal(2, { query: [], offset: 3 })).toBe(0);
    expect(getVisibleTotal(23, { query: [] })).toBe(23);
  });
});
