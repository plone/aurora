import { apiRequest, type ApiRequestParams } from '../../api';
import type PloneClient from '../../client';
import type { Login } from '@plone/types';
import type { RequestResponse } from '../types';

/** Exchanges the client's token, which must still be valid, for a new one. */
export async function loginRenew(
  this: PloneClient,
): Promise<RequestResponse<Login>> {
  const options: ApiRequestParams = { config: this.config };
  return apiRequest('post', '/@login-renew', options);
}
