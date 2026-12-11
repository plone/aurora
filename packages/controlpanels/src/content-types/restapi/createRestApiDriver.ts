import type { ContentTypesDriver } from '../driver';
import type { WorkflowChangeJob, WorkflowChangeRequest } from '../types';
import {
  restApiContentTypesClient,
  type ContentTypesClient,
} from './contentTypesClient';
import {
  toCapabilities,
  toContentTypePatch,
  toSettings,
  toSummary,
  toWorkflowChangeBody,
  toWorkflowChangeGroups,
  toWorkflowInfo,
  type ContentTypesBackend,
} from './contentTypesService';
import {
  toBehaviors,
  toContentTypeSettings,
  toContentTypeSummary,
  toDexterityTypePatch,
  toFieldTypes,
  toTypeSchemaPut,
  type DexterityTypeResponse,
  type DexterityTypesItem,
} from './dexterityTypes';
import { SITE_TYPE } from '../../shared/restapi/detectRestApi';
import {
  rethrowRequestError,
  wrapRequest,
  type RestApiRequest,
} from '../../shared/restapi/request';

// Shared by every control panel since plone/aurora#479.
export { detectRestApi } from '../../shared/restapi/detectRestApi';
export type { RestApiRequest } from '../../shared/restapi/request';

const typePath = (id: string) => `/@content-types/${encodeURIComponent(id)}`;
const dexterityPath = (id: string) =>
  `/@controlpanels/dexterity-types/${encodeURIComponent(id)}`;

/**
 * The content types driver for plone.restapi. It uses `@content-types`,
 * `@behaviors` and `@workflows` (plone/plone.restapi#2061) when `backend`
 * says the site has them (see `detectRestApi`), and
 * `@controlpanels/dexterity-types` otherwise, where every capability is off.
 * Schemas use `@types` either way, which can't reorder fieldsets.
 *
 * plone.restapi changes workflows one type at a time, while the request
 * waits, so a change is a finished job once it answers.
 *
 * `client` makes the requests to the services of plone/plone.restapi#2061,
 * typed: Aurora passes its `PloneClient`. Without it, they go through `send`
 * too, as in Volto. `send` makes the others, and detects the backend.
 */
export function createRestApiDriver(
  send: RestApiRequest,
  backend: ContentTypesBackend,
  client: ContentTypesClient = restApiContentTypesClient(send),
): ContentTypesDriver {
  // Fails with plone.restapi's message, and the status.
  const request = wrapRequest(send);
  // The same for `client`: `path` is only for the message of an error
  // without one.
  const call = <T>(
    method: Parameters<RestApiRequest>[0],
    path: string,
    response: Promise<{ data: T }>,
  ): Promise<T> =>
    response.then(({ data }) => data, rethrowRequestError(method, path));
  const jobs = new Map<string, WorkflowChangeJob>();
  const siteType = backend.siteType ?? SITE_TYPE;

  const dexterityType = (id: string) =>
    request<DexterityTypeResponse>('get', dexterityPath(id));

  const dryRun = (type: string, change: WorkflowChangeRequest) =>
    call(
      'post',
      `${typePath(type)}/workflow`,
      client.changeContentTypeWorkflow({
        type,
        data: { ...toWorkflowChangeBody(change, null, true), dry_run: true },
      }),
    );

  // The site default, and with it the types that follow it.
  const defaultChange = (
    change: WorkflowChangeRequest,
    current: string | null,
  ) => ({
    default: change.workflow,
    state_map: change.stateMap?.[current ?? ''] ?? {},
  });
  const planDefaultChange = (change: WorkflowChangeRequest) =>
    call(
      'post',
      '/@workflows',
      client.changeDefaultWorkflow({
        data: { ...defaultChange(change, null), dry_run: true },
      }),
    );
  const changeDefault = (
    change: WorkflowChangeRequest,
    current: string | null,
  ) =>
    call(
      'post',
      '/@workflows',
      client.changeDefaultWorkflow({
        data: { ...defaultChange(change, current), dry_run: false },
      }),
    );

  const listWorkflows = async () => {
    const listing = await call('get', '/@workflows', client.getWorkflows());
    const workflows = await Promise.all(
      listing.items.map(({ id }) =>
        call(
          'get',
          `/@workflows/${encodeURIComponent(id)}`,
          client.getWorkflowDefinition({ id }),
        ),
      ),
    );
    return {
      default: listing.default,
      workflows: workflows.map(toWorkflowInfo),
    };
  };

  const driver: ContentTypesDriver = {
    capabilities: toCapabilities(backend),

    listTypes: async () => {
      if (backend.contentTypes) {
        const { items } = await call(
          'get',
          '/@content-types',
          client.getContentTypes(),
        );
        return items.map((item) => toSummary(item, siteType));
      }
      const { items } = await request<{ items: DexterityTypesItem[] }>(
        'get',
        '/@controlpanels/dexterity-types',
      );
      return items.map((item) => toContentTypeSummary(item, siteType));
    },

    getType: async (id) =>
      backend.contentTypes
        ? toSettings(
            await call(
              'get',
              typePath(id),
              client.getContentType({ type: id }),
            ),
            siteType,
          )
        : toContentTypeSettings(id, await dexterityType(id), siteType),

    createType: async ({ title, id, description, copyFrom }) => {
      if (backend.contentTypes) {
        return toSummary(
          await call(
            'post',
            '/@content-types',
            client.createContentType({
              data: { title, id, description, copy_from: copyFrom },
            }),
          ),
          siteType,
        );
      }
      if (copyFrom) throw new Error('Copying types is not supported yet');
      const created = await request<{
        '@id': string;
        title?: string;
        description?: string;
      }>('post', '/@controlpanels/dexterity-types', {
        data: { title, id, description },
      });
      return toContentTypeSummary(
        {
          '@id': created['@id'],
          id: id ?? String(created['@id']).split('/').pop() ?? '',
          title: created.title ?? title,
          description: created.description,
          count: 0,
        },
        siteType,
      );
    },

    updateType: async (id, changes) => {
      if (backend.contentTypes) {
        await call(
          'patch',
          typePath(id),
          client.updateContentType({
            type: id,
            data: toContentTypePatch(changes),
          }),
        );
        return;
      }
      // The overview form turns behaviors on and off by name, so it needs
      // all of them to turn the others off.
      const all = changes.behaviors
        ? toBehaviors(await dexterityType(id)).map(({ name }) => name)
        : [];
      const patch = toDexterityTypePatch(changes, all);
      if (!Object.keys(patch).length) {
        throw new Error('Nothing to change that can be saved');
      }
      await request('patch', dexterityPath(id), { data: patch });
    },

    deleteType: async (id) => {
      if (backend.contentTypes) {
        await call(
          'delete',
          typePath(id),
          client.deleteContentType({ type: id }),
        );
        return;
      }
      await request('delete', dexterityPath(id));
    },

    getSchema: (id) =>
      call(
        'get',
        `/@types/${encodeURIComponent(id)}`,
        client.getType({ type: id }),
      ),

    saveSchema: async (id, schema) => {
      await request('put', `/@types/${encodeURIComponent(id)}`, {
        data: toTypeSchemaPut(schema),
      });
    },

    previewSchema: (id, behaviors) =>
      call(
        'get',
        `/@types/${encodeURIComponent(id)}`,
        client.getType({ type: id, behaviors }),
      ),

    listFieldTypes: async () => {
      // Plone has about 20 kinds of fields.
      const { items } = await request<{
        items: Array<{ token: string; title?: string | null }>;
      }>('get', '/@vocabularies/Fields', { params: { b_size: '100' } });
      return toFieldTypes(items ?? []);
    },

    listBehaviors: async () => {
      if (backend.behaviors) {
        return (await call('get', '/@behaviors', client.getBehaviors())).items;
      }
      // Every type's overview form lists every behavior of the site.
      const { items } = await request<{ items: DexterityTypesItem[] }>(
        'get',
        '/@controlpanels/dexterity-types',
      );
      return items[0] ? toBehaviors(await dexterityType(items[0].id)) : [];
    },

    listWorkflows: async () => (await listWorkflows()).workflows,

    getWorkflowAssignments: async () => {
      const [{ default: fallback }, types] = await Promise.all([
        listWorkflows(),
        driver.listTypes(),
      ]);
      return {
        default: fallback,
        types: Object.fromEntries(
          types.flatMap((type) =>
            type.workflow ? [[type.id, type.workflow]] : [],
          ),
        ),
      };
    },

    previewWorkflowChange: async (change) => {
      if (change.siteDefault) {
        const response = await planDefaultChange(change);
        return {
          workflow: response.workflow,
          groups: toWorkflowChangeGroups(
            response.types.length
              ? [{ type: response.types[0], response }]
              : [],
          ).map((group) => ({ ...group, types: response.types })),
          unaffected: response.unaffected,
        };
      }
      const runs = await Promise.all(
        (change.types ?? []).map(async (type) => ({
          type,
          response: await dryRun(type, change),
        })),
      );
      return {
        workflow: runs[0]?.response.workflow ?? change.workflow,
        groups: toWorkflowChangeGroups(runs),
        unaffected: runs.reduce(
          (sum, { response }) => sum + response.unaffected,
          0,
        ),
      };
    },

    changeWorkflow: async (change) => {
      let changed = 0;
      if (change.siteDefault) {
        const { current } = await planDefaultChange(change);
        changed = (await changeDefault(change, current)).changed ?? 0;
      } else {
        // One type at a time, as the backend changes them.
        for (const type of change.types ?? []) {
          const { current } = await dryRun(type, change);
          const result = await call(
            'post',
            `${typePath(type)}/workflow`,
            client.changeContentTypeWorkflow({
              type,
              data: {
                ...toWorkflowChangeBody(change, current, false),
                dry_run: false,
              },
            }),
          );
          changed += result.changed ?? 0;
        }
      }
      const job: WorkflowChangeJob = {
        id: `change-${jobs.size + 1}`,
        status: 'done',
        progress: 1,
        changed,
      };
      jobs.set(job.id, job);
      return job;
    },

    getWorkflowChangeJob: async (id) => {
      const job = jobs.get(id);
      if (!job) throw new Error(`No workflow change "${id}"`);
      return job;
    },
  };

  if (!driver.capabilities.schemaPreview) delete driver.previewSchema;
  if (!driver.capabilities.workflows) {
    delete driver.listWorkflows;
    delete driver.getWorkflowAssignments;
  }
  if (!driver.capabilities.workflowChange) {
    delete driver.previewWorkflowChange;
    delete driver.changeWorkflow;
    delete driver.getWorkflowChangeJob;
  }
  return driver;
}
