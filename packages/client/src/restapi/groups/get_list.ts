import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import type { GetGroupsResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

const getGroupsSchema = z.object({
  query: z.string().optional(),
  /**
   * Only with a `query`: Plone refuses it without one. Plone can return one
   * group more, which tells that there are others.
   */
  limit: z.number().optional(),
});

export type GetGroupsArgs = z.infer<typeof getGroupsSchema>;

export async function getGroups(
  this: PloneClient,
  { query, limit }: GetGroupsArgs = {},
): Promise<RequestResponse<GetGroupsResponse>> {
  const validatedArgs = getGroupsSchema.parse({
    query,
    limit,
  });

  const options: ApiRequestParams = {
    config: this.config,
    params: {
      ...(validatedArgs.query && { query: validatedArgs.query }),
      ...(validatedArgs.limit && { limit: validatedArgs.limit }),
    },
  };

  return apiRequest('get', '/@groups', options);
}
