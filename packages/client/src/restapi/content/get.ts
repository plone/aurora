import { apiRequest, type ApiRequestParams } from '../../api';
import type { Content } from '@plone/types';
import type PloneClient from '../../client';
import { z } from 'zod';
import type { RequestResponse } from '../types';

const expandParamsSchema = z.record(
  z.custom<`expand.${string}`>(
    (name) => typeof name === 'string' && name.startsWith('expand.'),
    { message: 'The names of `expandParams` must start with `expand.`' },
  ),
  z.union([z.string(), z.number(), z.boolean(), z.string().array()]),
);

const getContentArgsSchema = z.object({
  path: z.string(),
  version: z.string().optional(),
  page: z.number().optional(),
  fullObjects: z.boolean().optional(),
  expand: z.string().array().optional(),
  /**
   * Parameters of the expanded components, such as `expand.navigation.depth`.
   */
  expandParams: expandParamsSchema.optional(),
});

type GetContentArgs = z.infer<typeof getContentArgsSchema>;

export async function getContent(
  this: PloneClient,
  { path, version, page, fullObjects, expand, expandParams }: GetContentArgs,
): Promise<RequestResponse<Content>> {
  const validatedArgs = getContentArgsSchema.parse({
    path,
    version,
    page,
    fullObjects,
    expand,
    expandParams,
  });

  const options: ApiRequestParams = {
    config: this.config,
    maxRedirects: 0,
    params: {
      ...(validatedArgs.page && { page: validatedArgs.page }),
      ...(validatedArgs.version && { version: validatedArgs.version }),
      ...(validatedArgs.fullObjects && {
        fullobjects: validatedArgs.fullObjects,
      }),
    },
  };
  if (validatedArgs.expand) {
    options.params = {
      ...options.params,
      expand,
    };
  }
  for (const [name, value] of Object.entries(
    validatedArgs.expandParams ?? {},
  )) {
    // The expanders read a list as one value, separated by commas. An array
    // would go out as repeated `name:list` parameters.
    if (!Array.isArray(value)) options.params[name] = value;
    else if (value.length > 0) options.params[name] = value.join(',');
  }
  if (validatedArgs.version) {
    return apiRequest(
      'get',
      `${path}/@history/${validatedArgs.version}`,
      options,
    );
  }
  return apiRequest('get', path, options);
}
