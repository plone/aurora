import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const deleteContentTypeArgsSchema = z.object({
  type: z.string(),
});

export type DeleteContentTypeArgs = z.infer<typeof deleteContentTypeArgsSchema>;

/**
 * Deletes a Dexterity content type without items
 * (`DELETE /@content-types/{type}`).
 */
export async function deleteContentType(
  this: PloneClient,
  { type }: DeleteContentTypeArgs,
): Promise<RequestResponse<undefined>> {
  const validatedArgs = deleteContentTypeArgsSchema.parse({ type });

  const options: ApiRequestParams = {
    config: this.config,
  };

  return apiRequest(
    'delete',
    `/@content-types/${encodeURIComponent(validatedArgs.type)}`,
    options,
  );
}
