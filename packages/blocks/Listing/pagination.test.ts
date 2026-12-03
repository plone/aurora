import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import {
  getCurrentPage,
  getPageHref,
  getPageKey,
  getPageNumbers,
  getPageSize,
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

describe('getPageNumbers', () => {
  it('lists every page when there are few', () => {
    expect(getPageNumbers(1, 3)).toEqual([1, 2, 3]);
  });

  it('keeps the first, the last and the neighbours of the current page', () => {
    expect(getPageNumbers(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(getPageNumbers(1, 10)).toEqual([1, 2, null, 10]);
    expect(getPageNumbers(10, 10)).toEqual([1, null, 9, 10]);
  });
});
