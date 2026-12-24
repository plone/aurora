import { afterEach, describe, expect, it, vi } from 'vitest';
import PloneClient from '../../client';
import { mockFetch, sentRequest } from '../../testing/fetchMock';

// The test backend doesn't have `@workflows` yet (plone/plone.restapi#2061).
const cli = PloneClient.initialize({ apiPath: 'http://example.com' });

describe('workflows', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getWorkflows lists them, with the default', async () => {
    const fetchMock = mockFetch({
      '@id': 'http://example.com/@workflows',
      default: 'simple_publication_workflow',
      items: [
        {
          '@id': 'http://example.com/@workflows/simple_publication_workflow',
          id: 'simple_publication_workflow',
          title: 'Simple Publication Workflow',
          description: '',
          initial_state: 'private',
          states: ['pending', 'private', 'published'],
        },
      ],
    });

    const result = await cli.getWorkflows();

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/++api++/@workflows');
    expect(result.data.default).toBe('simple_publication_workflow');
  });

  it('getWorkflowDefinition gets one workflow', async () => {
    const fetchMock = mockFetch({
      '@id': 'http://example.com/@workflows/simple_publication_workflow',
      id: 'simple_publication_workflow',
      title: 'Simple Publication Workflow',
      description: '',
      initial_state: 'private',
      states: [
        {
          id: 'private',
          title: 'Private',
          description: '',
          transitions: ['publish'],
          visibility: 'restricted',
          permission_roles: { View: ['Manager', 'Owner'] },
        },
      ],
      transitions: [],
      types: ['Document'],
    });

    const result = await cli.getWorkflowDefinition({
      id: 'simple_publication_workflow',
    });

    const { method, url } = sentRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.pathname).toBe(
      '/++api++/@workflows/simple_publication_workflow',
    );
    expect(result.data.states[0].visibility).toBe('restricted');
  });

  it('changeDefaultWorkflow plans a change with dry_run', async () => {
    const fetchMock = mockFetch({
      workflow: 'intranet_workflow',
      current: 'simple_publication_workflow',
      states: [{ id: 'published', count: 1, suggested: 'external' }],
      unaffected: 0,
      types: ['Document', 'Event'],
    });

    const result = await cli.changeDefaultWorkflow({
      data: { default: 'intranet_workflow', dry_run: true },
    });

    const { method, url, body } = sentRequest(fetchMock);
    expect(method).toBe('POST');
    expect(url.pathname).toBe('/++api++/@workflows');
    expect(body).toEqual({ default: 'intranet_workflow', dry_run: true });
    // Typed as the plan.
    expect(result.data.types).toEqual(['Document', 'Event']);
  });

  it('changeDefaultWorkflow applies a change', async () => {
    const fetchMock = mockFetch({ default: 'intranet_workflow', changed: 2 });

    const result = await cli.changeDefaultWorkflow({
      data: {
        default: 'intranet_workflow',
        state_map: { published: 'external' },
      },
    });

    expect(sentRequest(fetchMock).body).toEqual({
      default: 'intranet_workflow',
      state_map: { published: 'external' },
    });
    // Typed as the result.
    expect(result.data.changed).toBe(2);
  });

  it('changeDefaultWorkflow needs the default', async () => {
    mockFetch({});

    await expect(
      // @ts-expect-error: the default is missing
      cli.changeDefaultWorkflow({ data: { dry_run: true } }),
    ).rejects.toThrow();
  });
});
