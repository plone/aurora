import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import type { LockInfo as UpdateLockResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';
import { lockPath } from './path';

export const updateLockArgsSchema = z.object({
  path: z.string(),
  locktoken: z.string().optional(),
});

export type UpdateLockArgs = z.infer<typeof updateLockArgsSchema>;

/** Refreshes a lock, so its timeout starts over. */
export async function updateLock(
  this: PloneClient,
  { path, locktoken }: UpdateLockArgs,
): Promise<RequestResponse<UpdateLockResponse>> {
  const validatedArgs = updateLockArgsSchema.parse({
    path,
    locktoken,
  });

  const options: ApiRequestParams = {
    headers: {
      'Lock-Token': validatedArgs.locktoken,
    },
    config: this.config,
  };
  return apiRequest('patch', lockPath(validatedArgs.path), options);
}
