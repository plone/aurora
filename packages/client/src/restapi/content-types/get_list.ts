import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetContentTypesResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

/** Every content type with its settings (`GET /@content-types`). */
export async function getContentTypes(
  this: PloneClient,
): Promise<RequestResponse<GetContentTypesResponse>> {
  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest('get', '/@content-types', options);
}
