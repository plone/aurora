import { z } from 'zod';
import { type ApiRequestParams, apiRequest } from '../../api';
import { createLockDataSchema } from '../../validation/lock';
import type { CreateLockResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';
import { lockPath } from './path';

export const createLockArgsSchema = z.object({
  path: z.string(),
  data: createLockDataSchema,
});

export type CreateLockArgs = z.infer<typeof createLockArgsSchema>;

export async function createLock(
  this: PloneClient,
  { path, data }: CreateLockArgs,
): Promise<RequestResponse<CreateLockResponse>> {
  const validatedArgs = createLockArgsSchema.parse({
    path,
    data,
  });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    config: this.config,
  };
  return apiRequest('post', lockPath(validatedArgs.path), options);
}
