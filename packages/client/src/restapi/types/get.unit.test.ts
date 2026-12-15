import { afterEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';
import { mockFetch, sentRequest } from '../../testing/fetchMock';

// The test backend's plone.restapi doesn't preview behaviors yet
// (plone/plone.restapi#2061).
const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

describe('getType request', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends no parameters without behaviors', async () => {
    const fetchMock = mockFetch({});

    await cli.getType({ type: 'Document' });

    const { url } = sentRequest(fetchMock);
    expect(url.pathname).toBe('/++api++/@types/Document');
    expect(url.search).toBe('');
  });

  it('previews the schema with other behaviors, in order', async () => {
    const fetchMock = mockFetch({});

    await cli.getType({
      type: 'Document',
      behaviors: ['plone.richtext', 'plone.leadimage'],
    });

    const { url } = sentRequest(fetchMock);
    expect(url.searchParams.get('behaviors')).toBe(
      'plone.richtext,plone.leadimage',
    );
  });

  it('previews the schema without any behavior', async () => {
    const fetchMock = mockFetch({});

    await cli.getType({ type: 'Document', behaviors: [] });

    const { url } = sentRequest(fetchMock);
    expect(url.searchParams.get('behaviors')).toBe('');
  });
});
