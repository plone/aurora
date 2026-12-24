import { apiRequest } from '@plone/client';
import type PloneClient from '@plone/client';
import {
  detectRestApi,
  type RestApiBackend,
  type RestApiRequest,
} from '@plone/controlpanels';

// How long to trust what a backend has, so each request doesn't ask again.
const TTL = 60_000;

const known = new Map<string, { at: number; backend: RestApiBackend }>();

/** plone.restapi requests with the client's configuration and credentials. */
export function restApiRequest(cli: PloneClient): RestApiRequest {
  return async (method, path, options) =>
    (
      await apiRequest(method, path, {
        config: cli.config,
        data: options?.data,
        params: options?.params,
        headers: options?.headers,
      })
    ).data;
}

/**
 * What the backend has, for every control panel of `@plone/controlpanels`:
 * each derives its capabilities from it. It is kept for a minute per
 * backend, unless an answer was unclear (e.g. the user may not see it).
 */
export async function restApiBackend(
  cli: PloneClient,
): Promise<RestApiBackend> {
  const key = cli.config.apiPath;
  const cached = known.get(key);
  if (cached && Date.now() - cached.at < TTL) return cached.backend;
  const { backend, clear } = await detectRestApi(restApiRequest(cli));
  if (clear) known.set(key, { at: Date.now(), backend });
  return backend;
}
