import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import { changeContentTypeWorkflowDataSchema } from '../../validation/content-types';
import type {
  ChangeContentTypeWorkflowResponse,
  ContentTypeWorkflowPlanResponse,
} from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const changeContentTypeWorkflowArgsSchema = z.object({
  type: z.string(),
  data: changeContentTypeWorkflowDataSchema,
});

export type ChangeContentTypeWorkflowArgs = z.infer<
  typeof changeContentTypeWorkflowArgsSchema
>;

/**
 * Changes the workflow of a content type, and moves its items to states of
 * the new one (`POST /@content-types/{type}/workflow`). With `dry_run`, it
 * changes nothing, and returns the planned change.
 */
export async function changeContentTypeWorkflow(
  this: PloneClient,
  args: ChangeContentTypeWorkflowArgs & {
    data: { dry_run: true };
  },
): Promise<RequestResponse<ContentTypeWorkflowPlanResponse>>;
export async function changeContentTypeWorkflow(
  this: PloneClient,
  args: ChangeContentTypeWorkflowArgs & {
    data: { dry_run?: false };
  },
): Promise<RequestResponse<ChangeContentTypeWorkflowResponse>>;
export async function changeContentTypeWorkflow(
  this: PloneClient,
  args: ChangeContentTypeWorkflowArgs,
): Promise<
  RequestResponse<
    ContentTypeWorkflowPlanResponse | ChangeContentTypeWorkflowResponse
  >
>;
export async function changeContentTypeWorkflow(
  this: PloneClient,
  { type, data }: ChangeContentTypeWorkflowArgs,
): Promise<
  RequestResponse<
    ContentTypeWorkflowPlanResponse | ChangeContentTypeWorkflowResponse
  >
> {
  const validatedArgs = changeContentTypeWorkflowArgsSchema.parse({
    type,
    data,
  });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    config: this.config,
  };

  return apiRequest(
    'post',
    `/@content-types/${encodeURIComponent(validatedArgs.type)}/workflow`,
    options,
  );
}
