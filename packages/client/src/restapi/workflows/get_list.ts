import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetWorkflowsResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

/** Every workflow, and the default one (`GET /@workflows`). */
export async function getWorkflows(
  this: PloneClient,
): Promise<RequestResponse<GetWorkflowsResponse>> {
  const options: ApiRequestParams = {
    config: this.config,
    params: {},
  };

  return apiRequest('get', '/@workflows', options);
}
