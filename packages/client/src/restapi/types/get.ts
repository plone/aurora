import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import type { GetTypeResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

const getTypeSchema = z.object({
  type: z.string(),
  /**
   * Previews the schema the type would have with these behaviors, in this
   * order: the list is complete, so behaviors left out are disabled.
   */
  behaviors: z.array(z.string()).optional(),
});

export type GetTypeArgs = z.infer<typeof getTypeSchema>;

export async function getType(
  this: PloneClient,
  { type, behaviors }: GetTypeArgs,
): Promise<RequestResponse<GetTypeResponse>> {
  const validatedArgs = getTypeSchema.parse({
    type,
    behaviors,
  });

  const options: ApiRequestParams = {
    config: this.config,
    params: validatedArgs.behaviors
      ? { behaviors: validatedArgs.behaviors.join(',') }
      : {},
  };
  const contentPathPath = `/@types/${validatedArgs.type}`;

  return apiRequest('get', contentPathPath, options);
}
