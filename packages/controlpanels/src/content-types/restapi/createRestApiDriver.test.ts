import { describe, expect, it, vi } from 'vitest';
import type { RestApiRequest } from '../../shared/restapi/request';
import { createRestApiDriver } from './createRestApiDriver';
import {
  restApiContentTypesClient,
  type ContentTypesClient,
} from './contentTypesClient';

const ALL = { contentTypes: true, behaviors: true, workflows: true };
const NONE = { contentTypes: false, behaviors: false, workflows: false };

/** A request that answers from `routes`, by method and path. */
function fakeRequest(routes: Record<string, unknown>) {
  return vi.fn(async (method: string, path: string) => {
    const key = `${method} ${path}`;
    if (!(key in routes)) {
      throw { status: 404, data: { message: `No ${key}` } };
    }
    const answer = routes[key];
    if (answer instanceof Error) throw answer;
    return answer;
  }) as unknown as RestApiRequest & ReturnType<typeof vi.fn>;
}

const overview = {
  '@id': 'http://localhost/@controlpanels/dexterity-types/Event',
  title: 'Event',
  data: { title: 'Event', 'plone.eventbasic': true, 'plone.locking': false },
  schema: {
    properties: {
      'plone.eventbasic': { title: 'Event Basic' },
      'plone.locking': { title: 'Locking' },
    },
    fieldsets: [
      { id: 'behaviors', fields: ['plone.eventbasic', 'plone.locking'] },
    ],
  },
};

describe('createRestApiDriver', () => {
  it("marks the backend's site type as the site", async () => {
    const item = (id: string) => ({
      '@id': id,
      id,
      title: id,
      content_count: 1,
      data: { title: id },
      schema: { fieldsets: [{ id: 'behaviors', fields: [] }] },
    });
    const request = fakeRequest({
      'get /@content-types': { items: [item('Site'), item('Plone Site')] },
      'get /@controlpanels/dexterity-types': {
        items: [
          { '@id': 'Site', id: 'Site', title: 'Site' },
          { '@id': 'Page', id: 'Page', title: 'Page' },
        ],
      },
    });
    const kinds = async (backend: typeof ALL) =>
      (
        await createRestApiDriver(request, {
          ...backend,
          siteType: 'Site',
        }).listTypes()
      ).map((type) => [type.id, type.kind]);
    expect(await kinds(ALL)).toEqual([
      ['Site', 'site'],
      ['Plone Site', 'dexterity'],
    ]);
    expect(await kinds(NONE)).toEqual([
      ['Site', 'site'],
      ['Page', 'dexterity'],
    ]);
  });

  it('lists types from @content-types when the backend has it', async () => {
    const request = fakeRequest({
      'get /@content-types': {
        items: [
          {
            '@id': 'x',
            id: 'Event',
            title: 'Event',
            content_count: 2,
            data: { title: 'Event' },
            schema: { fieldsets: [{ id: 'behaviors', fields: [] }] },
          },
        ],
      },
    });
    const driver = createRestApiDriver(request, ALL);
    expect(await driver.listTypes()).toMatchObject([
      { id: 'Event', count: 2, kind: 'dexterity' },
    ]);
    expect(driver.capabilities.workflowChange).toBe(true);
  });

  it('saves behaviors as the overview form on an older backend', async () => {
    const request = fakeRequest({
      'get /@controlpanels/dexterity-types/Event': overview,
      'patch /@controlpanels/dexterity-types/Event': undefined,
    });
    const driver = createRestApiDriver(request, NONE);
    expect(driver.previewSchema).toBeUndefined();
    await driver.updateType('Event', { behaviors: ['plone.locking'] });
    expect(request).toHaveBeenLastCalledWith(
      'patch',
      '/@controlpanels/dexterity-types/Event',
      { data: { 'plone.eventbasic': false, 'plone.locking': true } },
    );
  });

  it('changes a workflow with the state map of the current one', async () => {
    const request = fakeRequest({
      'post /@content-types/Event/workflow': {
        workflow: 'intranet_workflow',
        current: 'simple_publication_workflow',
        states: [{ id: 'published', count: 2, suggested: 'external' }],
        unaffected: 0,
        changed: 2,
      },
    });
    const driver = createRestApiDriver(request, ALL);
    const job = await driver.changeWorkflow!({
      types: ['Event'],
      workflow: 'intranet_workflow',
      stateMap: { simple_publication_workflow: { published: 'internal' } },
    });
    expect(job).toMatchObject({ status: 'done', changed: 2 });
    expect(request).toHaveBeenLastCalledWith(
      'post',
      '/@content-types/Event/workflow',
      {
        data: {
          workflow: 'intranet_workflow',
          state_map: { published: 'internal' },
          dry_run: false,
        },
      },
    );
  });

  it("fails with plone.restapi's message", async () => {
    const request = fakeRequest({
      'delete /@content-types/Event': Object.assign(new Error('Conflict'), {
        status: 409,
        response: { body: { error: { message: 'The type has items' } } },
      }),
    });
    const driver = createRestApiDriver(request, ALL);
    await expect(driver.deleteType('Event')).rejects.toMatchObject({
      message: 'The type has items',
      status: 409,
    });
  });

  describe('with a client', () => {
    /**
     * A client that answers like `restApiContentTypesClient` with the
     * `routes`, and records its calls by method name.
     */
    function fakeClient(routes: Record<string, unknown>) {
      const calls: Array<[string, unknown]> = [];
      const answers = restApiContentTypesClient(fakeRequest(routes));
      const client = Object.fromEntries(
        Object.entries(answers).map(([name, method]) => [
          name,
          (args?: unknown) => {
            calls.push([name, args]);
            return (method as (args?: unknown) => unknown)(args);
          },
        ]),
      ) as unknown as ContentTypesClient;
      return { client, calls };
    }

    it('makes the requests of the new services with the client', async () => {
      const request = fakeRequest({});
      const { client, calls } = fakeClient({
        'get /@content-types/News%20Item': {
          '@id': 'News Item',
          id: 'News Item',
          title: 'News Item',
          content_count: 0,
          data: { title: 'News Item' },
          schema: { fieldsets: [] },
        },
        'get /@types/News%20Item': { title: 'News Item' },
        'post /@content-types/Event/workflow': {
          workflow: 'intranet_workflow',
          current: 'simple_publication_workflow',
          states: [],
          unaffected: 0,
          changed: 1,
        },
      });
      const driver = createRestApiDriver(request, ALL, client);

      await driver.getType('News Item');
      await driver.previewSchema!('News Item', ['plone.leadimage']);
      await driver.changeWorkflow!({
        types: ['Event'],
        workflow: 'intranet_workflow',
      });

      expect(request).not.toHaveBeenCalled();
      expect(calls).toEqual([
        ['getContentType', { type: 'News Item' }],
        ['getType', { type: 'News Item', behaviors: ['plone.leadimage'] }],
        [
          'changeContentTypeWorkflow',
          {
            type: 'Event',
            data: {
              workflow: 'intranet_workflow',
              state_map: {},
              dry_run: true,
            },
          },
        ],
        [
          'changeContentTypeWorkflow',
          {
            type: 'Event',
            data: {
              workflow: 'intranet_workflow',
              state_map: {},
              dry_run: false,
            },
          },
        ],
      ]);
    });

    it('changes the default workflow with the client', async () => {
      const { client, calls } = fakeClient({
        'post /@workflows': {
          workflow: 'intranet_workflow',
          current: 'simple_publication_workflow',
          states: [],
          unaffected: 0,
          types: ['Document'],
          changed: 3,
        },
      });
      const driver = createRestApiDriver(fakeRequest({}), ALL, client);

      const job = await driver.changeWorkflow!({
        siteDefault: true,
        workflow: 'intranet_workflow',
        stateMap: { simple_publication_workflow: { published: 'internal' } },
      });

      expect(job).toMatchObject({ status: 'done', changed: 3 });
      expect(calls.map(([, args]) => args)).toEqual([
        {
          data: { default: 'intranet_workflow', state_map: {}, dry_run: true },
        },
        {
          data: {
            default: 'intranet_workflow',
            state_map: { published: 'internal' },
            dry_run: false,
          },
        },
      ]);
    });

    it('keeps the fallback requests of older backends', async () => {
      const request = fakeRequest({
        'delete /@controlpanels/dexterity-types/Event': undefined,
      });
      const { client, calls } = fakeClient({});
      const driver = createRestApiDriver(request, NONE, client);

      await driver.deleteType('Event');

      expect(calls).toEqual([]);
      expect(request).toHaveBeenCalledWith(
        'delete',
        '/@controlpanels/dexterity-types/Event',
        undefined,
      );
    });

    it("fails with plone.restapi's message, and the status", async () => {
      const client = {
        ...restApiContentTypesClient(fakeRequest({})),
        // As `@plone/client` rejects.
        deleteContentType: () =>
          Promise.reject({
            status: 409,
            data: { message: 'The type has items' },
          }),
        getContentTypes: () => Promise.reject({ status: 500, data: '' }),
      } as ContentTypesClient;
      const driver = createRestApiDriver(fakeRequest({}), ALL, client);

      await expect(driver.deleteType('Event')).rejects.toMatchObject({
        message: 'The type has items',
        status: 409,
      });
      await expect(driver.listTypes()).rejects.toMatchObject({
        message: '500 get /@content-types',
        status: 500,
      });
    });
  });
});
