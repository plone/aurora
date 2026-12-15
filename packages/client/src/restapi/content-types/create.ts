import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import { createContentTypeDataSchema } from '../../validation/content-types';
import type { CreateContentTypeResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const createContentTypeArgsSchema = z.object({
  data: createContentTypeDataSchema,
});

export type CreateContentTypeArgs = z.infer<typeof createContentTypeArgsSchema>;

/**
 * Creates a Dexterity content type, or a copy of one with `copy_from`
 * (`POST /@content-types`).
 */
export async function createContentType(
  this: PloneClient,
  { data }: CreateContentTypeArgs,
): Promise<RequestResponse<CreateContentTypeResponse>> {
  const validatedArgs = createContentTypeArgsSchema.parse({ data });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    config: this.config,
  };

  return apiRequest('post', '/@content-types', options);
}
