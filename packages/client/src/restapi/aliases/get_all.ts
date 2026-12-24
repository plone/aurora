import { z } from 'zod';
import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetAllAliasesResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const getAllAliasesArgsSchema = z
  .object({
    query: z.string().optional(),
    manual: z.boolean().optional(),
    datetime: z.string().optional(),
    start: z.string().optional(),
    end: z.string().optional(),
    batchStart: z.number().int().nonnegative().optional(),
    batchSize: z.number().int().positive().optional(),
  })
  .optional();

export type GetAllAliasesArgs = z.infer<typeof getAllAliasesArgsSchema>;

export async function getAllAliases(
  this: PloneClient,
  args?: GetAllAliasesArgs,
): Promise<RequestResponse<GetAllAliasesResponse>> {
  const { query, manual, datetime, start, end, batchStart, batchSize } =
    getAllAliasesArgsSchema.parse(args) ?? {};

  const options: ApiRequestParams = {
    config: this.config,
    params: {
      ...(query && { q: query }),
      ...(manual !== undefined && { manual: manual ? 'yes' : 'no' }),
      ...(datetime && { datetime }),
      ...(start && { start }),
      ...(end && { end }),
      ...(batchStart !== undefined && { b_start: batchStart }),
      ...(batchSize !== undefined && { b_size: batchSize }),
    },
  };

  return apiRequest('get', '/@aliases', options);
}
