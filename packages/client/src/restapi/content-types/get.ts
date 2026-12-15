import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetContentTypeResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const getContentTypeArgsSchema = z.object({
  type: z.string(),
});

export type GetContentTypeArgs = z.infer<typeof getContentTypeArgsSchema>;

/** A content type with its settings (`GET /@content-types/{type}`). */
export async function getContentType(
  this: PloneClient,
  { type }: GetContentTypeArgs,
): Promise<RequestResponse<GetContentTypeResponse>> {
  const validatedArgs = getContentTypeArgsSchema.parse({ type });

  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest(
    'get',
    `/@content-types/${encodeURIComponent(validatedArgs.type)}`,
    options,
  );
}
