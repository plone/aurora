import { apiRequest, type ApiRequestParams } from '../../api';
import type PloneClient from '../../client';
import { z } from 'zod';
import { updateContentDataSchema } from '../../validation/content';
import type { UpdateContentResponse } from '@plone/types';
import type { RequestResponse } from '../types';

export const updateContentArgsSchema = z.object({
  path: z.string(),
  data: updateContentDataSchema,
  /** The token of the user's own lock on the item. */
  locktoken: z.string().optional(),
});

export type UpdateContentArgs = z.infer<typeof updateContentArgsSchema>;

export async function updateContent(
  this: PloneClient,
  { path, data, locktoken }: UpdateContentArgs,
): Promise<RequestResponse<UpdateContentResponse>> {
  const validatedArgs = updateContentArgsSchema.parse({
    path,
    data,
    locktoken,
  });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    headers: { 'Lock-Token': validatedArgs.locktoken },
    config: this.config,
  };
  return apiRequest('patch', validatedArgs.path, options);
}
