import { apiRequest, type ApiRequestParams } from '../../api';
import type { GetQuerystringResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export type QuerystringArgs = {
  /**
   * The content whose indexes to get, the site root by default. Their titles
   * and values are in the language of this content in a multilingual site.
   */
  path?: string;
  /** The language to ask for the titles and values in. */
  language?: string;
};

export async function getQuerystring(
  this: PloneClient,
  { path = '', language }: QuerystringArgs = {},
): Promise<RequestResponse<GetQuerystringResponse>> {
  const options: ApiRequestParams = {
    config: this.config,
    params: {},
    ...(language && { headers: { 'Accept-Language': language } }),
  };

  return apiRequest('get', `${path.replace(/\/$/, '')}/@querystring`, options);
}
