import { afterEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';
import { mockFetch, sentRequest } from '../../testing/fetchMock';

// The test backend doesn't have `@behaviors` yet (plone/plone.restapi#2061).
const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

describe('getBehaviors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists the behaviors', async () => {
    const fetchMock = mockFetch({
      '@id': 'http://example.com/@behaviors',
      items: [
        {
          name: 'plone.leadimage',
          title: 'Lead Image',
          description: 'Adds image and image caption fields',
          fieldsets: [
            {
              id: 'default',
              title: 'Default',
              fields: ['image', 'image_caption'],
            },
          ],
        },
      ],
      items_total: 1,
    });

    const result = await cli.getBehaviors();

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/++api++/@behaviors');
    expect(result.data.items[0].fieldsets[0].fields).toContain('image');
  });
});
