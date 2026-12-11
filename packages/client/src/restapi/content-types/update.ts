import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import { updateContentTypeDataSchema } from '../../validation/content-types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const updateContentTypeArgsSchema = z.object({
  type: z.string(),
  data: updateContentTypeDataSchema,
});

export type UpdateContentTypeArgs = z.infer<typeof updateContentTypeArgsSchema>;

/**
 * Changes some settings of a content type (`PATCH /@content-types/{type}`).
 * Settings left out keep their values.
 */
export async function updateContentType(
  this: PloneClient,
  { type, data }: UpdateContentTypeArgs,
): Promise<RequestResponse<undefined>> {
  const validatedArgs = updateContentTypeArgsSchema.parse({ type, data });

  const options: ApiRequestParams = {
    data: validatedArgs.data,
    config: this.config,
  };

  return apiRequest(
    'patch',
    `/@content-types/${encodeURIComponent(validatedArgs.type)}`,
    options,
  );
}
