import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import { changeDefaultWorkflowDataSchema } from '../../validation/content-types';
import type {
  ChangeDefaultWorkflowResponse,
  DefaultWorkflowPlanResponse,
} from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const changeDefaultWorkflowArgsSchema = z.object({
  data: changeDefaultWorkflowDataSchema,
});

export type ChangeDefaultWorkflowArgs = z.infer<
  typeof changeDefaultWorkflowArgsSchema
>;

/**
 * Changes the default workflow, and moves the items of the content types
 * following it to states of the new one (`POST /@workflows`). With `dry_run`,
 * it changes nothing, and returns the planned change.
 */
export async function changeDefaultWorkflow(
  this: PloneClient,
  args: ChangeDefaultWorkflowArgs & { data: { dry_run: true } },
): Promise<RequestResponse<DefaultWorkflowPlanResponse>>;
export async function changeDefaultWorkflow(
  this: PloneClient,
  args: ChangeDefaultWorkflowArgs & { data: { dry_run?: false } },
): Promise<RequestResponse<ChangeDefaultWorkflowResponse>>;
export async function changeDefaultWorkflow(
  this: PloneClient,
  args: ChangeDefaultWorkflowArgs,
): Promise<
  RequestResponse<DefaultWorkflowPlanResponse | ChangeDefaultWorkflowResponse>
>;
export async function changeDefaultWorkflow(
  this: PloneClient,
  { data }: ChangeDefaultWorkflowArgs,
): Promise<
  RequestResponse<DefaultWorkflowPlanResponse | ChangeDefaultWorkflowResponse>
> {
  const validatedArgs = changeDefaultWorkflowArgsSchema.parse({ data });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    config: this.config,
  };

  return apiRequest('post', '/@workflows', options);
}
