import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const uploadAliasesArgsSchema = z.object({
  file: z.instanceof(Blob),
});

export type UploadAliasesArgs = z.infer<typeof uploadAliasesArgsSchema>;

export async function uploadAliases(
  this: PloneClient,
  { file }: UploadAliasesArgs,
): Promise<RequestResponse<undefined>> {
  const validatedArgs = uploadAliasesArgsSchema.parse({ file });

  const data = new FormData();
  data.append('file', validatedArgs.file);

  const options: ApiRequestParams = {
    data,
    config: this.config,
  };

  return apiRequest('post', '/@aliases', options);
}
