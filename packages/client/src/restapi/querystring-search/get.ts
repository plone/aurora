import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import { querystringSearchDataSchema } from '../../validation/querystring-search';
import type { QuerystringSearchResponse } from '@plone/types';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export type QuerystringSearchArgs = z.infer<typeof querystringSearchDataSchema>;

/**
 * Searches with a querystring query. `path` is the context of the search,
 * the site root by default: relative path criteria resolve against it.
 */
export async function querystringSearch(
  this: PloneClient,
  args: QuerystringSearchArgs,
): Promise<RequestResponse<QuerystringSearchResponse>> {
  const { path, post, ...data } = querystringSearchDataSchema.parse(args);
  const endpoint = `${path && path !== '/' ? path : ''}/@querystring-search`;

  if (post) {
    const options: ApiRequestParams = {
      data,
      config: this.config,
    };

    return apiRequest('post', endpoint, options);
  } else {
    const encodedQuery = encodeURIComponent(JSON.stringify(data));

    const options: ApiRequestParams = {
      config: this.config,
      params: {
        ...(encodedQuery && { query: encodedQuery }),
      },
    };

    return apiRequest('get', endpoint, options);
  }
}
