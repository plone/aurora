import { afterEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';
import { mockFetch, sentRequest } from '../../testing/fetchMock';

// The test backend doesn't have `@content-types` yet
// (plone/plone.restapi#2061), so these tests check the requests.
const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

const settings = {
  '@id': 'http://example.com/@content-types/News%20Item',
  id: 'News Item',
  title: 'News Item',
  content_count: 2,
  data: { title: 'News Item', global_allow: true },
  schema: { fieldsets: [], properties: {}, required: [] },
  workflow: { chain: ['simple_publication_workflow'], follows_default: true },
};

describe('content types', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getContentTypes lists them', async () => {
    const fetchMock = mockFetch({
      '@id': 'http://example.com/@content-types',
      items: [settings],
      items_total: 1,
    });

    const result = await cli.getContentTypes();

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/++api++/@content-types');
    expect(result.data.items[0].workflow.chain).toEqual([
      'simple_publication_workflow',
    ]);
  });

  it('getContentType encodes the type', async () => {
    const fetchMock = mockFetch(settings);

    const result = await cli.getContentType({ type: 'News Item' });

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/++api++/@content-types/News%20Item');
    expect(result.data.content_count).toBe(2);
  });

  it('createContentType posts the title, the id and the type to copy', async () => {
    const fetchMock = mockFetch(settings, 201);

    const result = await cli.createContentType({
      data: { title: 'Conference', id: 'conference', copy_from: 'Event' },
    });

    const { method, url, body } = sentRequest(fetchMock);
    expect(method).toBe('POST');
    expect(url.pathname).toBe('/++api++/@content-types');
    expect(body).toEqual({
      title: 'Conference',
      id: 'conference',
      copy_from: 'Event',
    });
    expect(result.status).toBe(201);
  });

  it('createContentType needs a title', async () => {
    mockFetch(settings, 201);

    await expect(
      // @ts-expect-error: the title is missing
      cli.createContentType({ data: { id: 'conference' } }),
    ).rejects.toThrow();
  });

  it('updateContentType patches any setting, those of add-ons too', async () => {
    const fetchMock = mockFetch();

    await cli.updateContentType({
      type: 'News Item',
      data: {
        searchable: false,
        allowed_content_types_mode: 'selected',
        sponsors_enabled: true,
      },
    });

    const { method, url, body } = sentRequest(fetchMock);
    expect(method).toBe('PATCH');
    expect(url.pathname).toBe('/++api++/@content-types/News%20Item');
    expect(body).toEqual({
      searchable: false,
      allowed_content_types_mode: 'selected',
      sponsors_enabled: true,
    });
  });

  it('deleteContentType deletes the type', async () => {
    const fetchMock = mockFetch();

    const result = await cli.deleteContentType({ type: 'conference' });

    const { method, url, body } = sentRequest(fetchMock);
    expect(method).toBe('DELETE');
    expect(url.pathname).toBe('/++api++/@content-types/conference');
    expect(body).toBeUndefined();
    expect(result.status).toBe(204);
  });

  it('getContentTypeWorkflow gets the workflow chain', async () => {
    const fetchMock = mockFetch({
      '@id': 'http://example.com/@content-types/Event/workflow',
      chain: ['simple_publication_workflow'],
      follows_default: true,
    });

    const result = await cli.getContentTypeWorkflow({ type: 'Event' });

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/++api++/@content-types/Event/workflow');
    expect(result.data.follows_default).toBe(true);
  });

  it('changeContentTypeWorkflow plans a change with dry_run', async () => {
    const fetchMock = mockFetch({
      workflow: 'intranet_workflow',
      current: 'simple_publication_workflow',
      states: [{ id: 'published', count: 1, suggested: 'external' }],
      unaffected: 0,
    });

    const result = await cli.changeContentTypeWorkflow({
      type: 'News Item',
      data: { workflow: 'intranet_workflow', dry_run: true },
    });

    const { method, url, body } = sentRequest(fetchMock);
    expect(method).toBe('POST');
    expect(url.pathname).toBe('/++api++/@content-types/News%20Item/workflow');
    expect(body).toEqual({ workflow: 'intranet_workflow', dry_run: true });
    // Typed as the plan.
    expect(result.data.states[0].suggested).toBe('external');
  });

  it('changeContentTypeWorkflow applies a change with a state map', async () => {
    const fetchMock = mockFetch({
      workflow: 'intranet_workflow',
      follows_default: false,
      changed: 2,
    });

    const result = await cli.changeContentTypeWorkflow({
      type: 'Event',
      data: {
        workflow: 'intranet_workflow',
        state_map: { published: 'external' },
      },
    });

    expect(sentRequest(fetchMock).body).toEqual({
      workflow: 'intranet_workflow',
      state_map: { published: 'external' },
    });
    // Typed as the result.
    expect(result.data.changed).toBe(2);
  });

  it('changeContentTypeWorkflow follows the default again, or no workflow', async () => {
    const fetchMock = mockFetch({
      workflow: null,
      follows_default: false,
      changed: 0,
    });

    await cli.changeContentTypeWorkflow({
      type: 'Event',
      data: { follows_default: true },
    });
    await cli.changeContentTypeWorkflow({
      type: 'Event',
      data: { workflow: null },
    });

    expect(sentRequest(fetchMock, 0).body).toEqual({ follows_default: true });
    expect(sentRequest(fetchMock, 1).body).toEqual({ workflow: null });
  });
});
