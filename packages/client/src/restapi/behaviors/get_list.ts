import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetBehaviorsResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

/** Every behavior that can be enabled on content types (`GET /@behaviors`). */
export async function getBehaviors(
  this: PloneClient,
): Promise<RequestResponse<GetBehaviorsResponse>> {
  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest('get', '/@behaviors', options);
}
