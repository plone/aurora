import type { BehaviorInfo, TypeSchema } from '../types';
import type {
  ContentTypeResponse,
  WorkflowChangeBody,
  WorkflowDryRunResponse,
  WorkflowResponse,
} from './contentTypesService';
import type { RestApiRequest } from '../../shared/restapi/request';

/** The body of `POST @workflows`, which changes the default workflow. */
export interface DefaultWorkflowChangeBody {
  default: string | null;
  state_map?: Record<string, string>;
  dry_run?: boolean;
}

/**
 * The requests that the content types driver makes to the services of
 * plone/plone.restapi#2061 (`@content-types`, `@behaviors`, `@workflows`, and
 * the behaviors preview of `@types`), typed.
 *
 * The methods have the names, the arguments and the results of
 * `@plone/client`'s, so Aurora passes its `PloneClient`. Apps without
 * `@plone/client`, such as Volto, get them from their `RestApiRequest` with
 * `restApiContentTypesClient`. The package doesn't depend on `@plone/client`:
 * the shapes are declared here, with what the driver reads.
 */
export interface ContentTypesClient {
  getContentTypes(): Promise<{ data: { items: ContentTypeResponse[] } }>;
  getContentType(args: {
    type: string;
  }): Promise<{ data: ContentTypeResponse }>;
  createContentType(args: {
    data: {
      title: string;
      id?: string;
      description?: string;
      copy_from?: string;
    };
  }): Promise<{ data: ContentTypeResponse }>;
  updateContentType(args: {
    type: string;
    data: Record<string, unknown>;
  }): Promise<{ data: unknown }>;
  deleteContentType(args: { type: string }): Promise<{ data: unknown }>;
  changeContentTypeWorkflow(args: {
    type: string;
    data: WorkflowChangeBody & { dry_run: true };
  }): Promise<{ data: WorkflowDryRunResponse }>;
  changeContentTypeWorkflow(args: {
    type: string;
    data: WorkflowChangeBody & { dry_run?: false };
  }): Promise<{ data: { changed: number } }>;
  getBehaviors(): Promise<{ data: { items: BehaviorInfo[] } }>;
  getWorkflows(): Promise<{
    data: { default: string | null; items: Array<{ id: string }> };
  }>;
  getWorkflowDefinition(args: {
    id: string;
  }): Promise<{ data: WorkflowResponse }>;
  changeDefaultWorkflow(args: {
    data: DefaultWorkflowChangeBody & { dry_run: true };
  }): Promise<{ data: WorkflowDryRunResponse & { types: string[] } }>;
  changeDefaultWorkflow(args: {
    data: DefaultWorkflowChangeBody & { dry_run?: false };
  }): Promise<{ data: { changed: number } }>;
  /** With `behaviors`, previews the schema with these behaviors, in order. */
  getType(args: {
    type: string;
    behaviors?: string[];
  }): Promise<{ data: TypeSchema }>;
}

const typePath = (type: string) =>
  `/@content-types/${encodeURIComponent(type)}`;

/**
 * A `ContentTypesClient` that sends its requests with `send`, for apps
 * without `@plone/client`, such as Volto.
 */
export function restApiContentTypesClient(
  send: RestApiRequest,
): ContentTypesClient {
  const data = async <T>(response: Promise<T>) => ({ data: await response });
  return {
    getContentTypes: () => data(send('get', '/@content-types')),
    getContentType: ({ type }) => data(send('get', typePath(type))),
    createContentType: ({ data: body }) =>
      data(send('post', '/@content-types', { data: body })),
    updateContentType: ({ type, data: body }) =>
      data(send('patch', typePath(type), { data: body })),
    deleteContentType: ({ type }) => data(send('delete', typePath(type))),
    changeContentTypeWorkflow: (({ type, data: body }) =>
      data(
        send('post', `${typePath(type)}/workflow`, { data: body }),
      )) as ContentTypesClient['changeContentTypeWorkflow'],
    getBehaviors: () => data(send('get', '/@behaviors')),
    getWorkflows: () => data(send('get', '/@workflows')),
    getWorkflowDefinition: ({ id }) =>
      data(send('get', `/@workflows/${encodeURIComponent(id)}`)),
    changeDefaultWorkflow: (({ data: body }) =>
      data(
        send('post', '/@workflows', { data: body }),
      )) as ContentTypesClient['changeDefaultWorkflow'],
    getType: ({ type, behaviors }) =>
      data(
        behaviors
          ? send('get', `/@types/${encodeURIComponent(type)}`, {
              params: { behaviors: behaviors.join(',') },
            })
          : send('get', `/@types/${encodeURIComponent(type)}`),
      ),
  };
}
