import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import { linkTitle, parseManualLink, resolveManualLink } from './manualLink';

const ORIGIN = 'http://localhost:3000';

describe('parseManualLink', () => {
  let apiPath: unknown;

  beforeEach(() => {
    apiPath = config.settings.apiPath;
    config.settings.apiPath = 'http://localhost:8080/Plone';
  });

  afterEach(() => {
    config.settings.apiPath = apiPath as string;
  });

  it('reads a path as an item of the site', () => {
    expect(parseManualLink('/news/an-item', ORIGIN)).toEqual({
      kind: 'internal',
      path: '/news/an-item',
    });
  });

  it('reads a URL of the backend as an item of the site', () => {
    expect(
      parseManualLink('http://localhost:8080/Plone/news/an-item', ORIGIN),
    ).toEqual({ kind: 'internal', path: '/news/an-item' });
  });

  it('reads a URL of this frontend as an item of the site', () => {
    expect(parseManualLink(`${ORIGIN}/news/an-item`, ORIGIN)).toEqual({
      kind: 'internal',
      path: '/news/an-item',
    });
  });

  it('leaves out the query, the fragment, a trailing slash and a view', () => {
    expect(parseManualLink('/news/an-item/?a=1#top', ORIGIN)).toEqual({
      kind: 'internal',
      path: '/news/an-item',
    });
    expect(parseManualLink(`${ORIGIN}/news/an-item/@@edit`, ORIGIN)).toEqual({
      kind: 'internal',
      path: '/news/an-item',
    });
  });

  it('reads any other URL as an external link', () => {
    expect(parseManualLink('https://plone.org/news', ORIGIN)).toEqual({
      kind: 'external',
      url: 'https://plone.org/news',
    });
  });

  it('adds https to an external URL without its scheme', () => {
    expect(parseManualLink('  plone.org/news ', ORIGIN)).toEqual({
      kind: 'external',
      url: 'https://plone.org/news',
    });
    expect(parseManualLink('//plone.org', ORIGIN)).toEqual({
      kind: 'external',
      url: 'https://plone.org/',
    });
  });

  it('refuses text that is no link', () => {
    expect(parseManualLink('', ORIGIN)).toBeNull();
    expect(parseManualLink('not a link', ORIGIN)).toBeNull();
    expect(parseManualLink('plone', ORIGIN)).toBeNull();
    expect(parseManualLink('javascript:alert(1)', ORIGIN)).toBeNull();
    expect(parseManualLink('mailto:info@plone.org', ORIGIN)).toBeNull();
  });
});

describe('linkTitle', () => {
  it('is the URL without its scheme and trailing slash', () => {
    expect(linkTitle('https://plone.org/')).toBe('plone.org');
    expect(linkTitle('https://plone.org/news')).toBe('plone.org/news');
  });
});

describe('resolveManualLink', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('turns an external URL into a link', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      resolveManualLink({ kind: 'external', url: 'https://plone.org/news' }),
    ).resolves.toEqual({
      '@id': 'https://plone.org/news',
      title: 'plone.org/news',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('looks up the item at a path with all its metadata', async () => {
    const item = {
      '@id': '/news/an-item',
      '@type': 'News Item',
      title: 'An item',
      description: 'Its description',
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: { items: [item] } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      resolveManualLink({ kind: 'internal', path: '/news/an-item' }),
    ).resolves.toEqual(item);
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/@objectBrowserWidget/news/an-item?path.depth=0&metadata_fields:list=_all',
    );
  });

  it('keeps a path with no item as a link', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ results: { items: [] } }),
      }),
    );

    await expect(
      resolveManualLink({ kind: 'internal', path: '/news/@@search' }),
    ).resolves.toEqual({ '@id': '/news/@@search', title: '/news/@@search' });
  });
});
