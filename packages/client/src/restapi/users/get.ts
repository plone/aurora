import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import type { User as GetUserResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

const getUserSchema = z.object({
  id: z.string(),
  /** How many of the user's groups to get. Plone's default is 25. */
  b_size: z.number().optional(),
});

export type UserArgs = z.infer<typeof getUserSchema>;

export async function getUser(
  this: PloneClient,
  { id, b_size }: UserArgs,
): Promise<RequestResponse<GetUserResponse>> {
  const validatedArgs = getUserSchema.parse({
    id,
    b_size,
  });

  const options: ApiRequestParams = {
    config: this.config,
    params: {
      ...(validatedArgs.b_size !== undefined && {
        b_size: validatedArgs.b_size,
      }),
    },
  };
  const userName = `@users/${validatedArgs.id}`;

  return apiRequest('get', userName, options);
}
