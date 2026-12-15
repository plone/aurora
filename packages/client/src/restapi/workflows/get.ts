import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetWorkflowDefinitionResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const getWorkflowDefinitionArgsSchema = z.object({
  id: z.string(),
});

export type GetWorkflowDefinitionArgs = z.infer<
  typeof getWorkflowDefinitionArgsSchema
>;

/**
 * A workflow with its states and transitions (`GET /@workflows/{id}`).
 * `getWorkflow` is the `@workflow` of an item.
 */
export async function getWorkflowDefinition(
  this: PloneClient,
  { id }: GetWorkflowDefinitionArgs,
): Promise<RequestResponse<GetWorkflowDefinitionResponse>> {
  const validatedArgs = getWorkflowDefinitionArgsSchema.parse({ id });

  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest(
    'get',
    `/@workflows/${encodeURIComponent(validatedArgs.id)}`,
    options,
  );
}
