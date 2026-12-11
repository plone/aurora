import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetContentTypeWorkflowResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const getContentTypeWorkflowArgsSchema = z.object({
  type: z.string(),
});

export type GetContentTypeWorkflowArgs = z.infer<
  typeof getContentTypeWorkflowArgsSchema
>;

/** The workflow chain of a content type (`GET /@content-types/{type}/workflow`). */
export async function getContentTypeWorkflow(
  this: PloneClient,
  { type }: GetContentTypeWorkflowArgs,
): Promise<RequestResponse<GetContentTypeWorkflowResponse>> {
  const validatedArgs = getContentTypeWorkflowArgsSchema.parse({ type });

  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest(
    'get',
    `/@content-types/${encodeURIComponent(validatedArgs.type)}/workflow`,
    options,
  );
}
