/**
 * Calls plone.restapi: `path` is relative to the site, e.g. `/@types/Event`.
 * Resolves with the response's body, and rejects on an error status with an
 * error whose `status` is the status and whose `data` (or `response.body`) is
 * the body, like `@plone/client` and Volto's `Api` do. Every app passes its
 * own, with its credentials.
 */
export type RestApiRequest = <T = unknown>(
  method: 'get' | 'post' | 'patch' | 'put' | 'delete',
  path: string,
  options?: { data?: unknown; params?: Record<string, string> },
) => Promise<T>;

/** The status of a failed request, from what a `RestApiRequest` rejects with. */
export function statusOf(error: unknown): number | undefined {
  return Number((error as { status?: number })?.status) || undefined;
}

/**
 * The message of a plone.restapi error, for the UI: from the body, as
 * `@plone/client` (`data`) or superagent (`response.body`) give it.
 */
export function errorMessage(error: unknown, fallback: string): string {
  const failure = error as {
    data?: { message?: string; error?: { message?: string } };
    response?: { body?: { message?: string; error?: { message?: string } } };
    message?: string;
  };
  const body = failure?.data ?? failure?.response?.body;
  return body?.message || body?.error?.message || failure?.message || fallback;
}

/**
 * Rethrows what a request to plone.restapi rejected with, as an `Error` whose
 * `message` is `errorMessage(error, fallback)` and whose `status` is
 * `statusOf(error)`. The fallback is `${status} ${method} ${path}` without
 * the query string of `path`, which may hold searches or emails, so they
 * never reach an error shown or copied in the UI. For requests that don't go
 * through a `RestApiRequest`, such as the methods of `@plone/client`.
 */
export function rethrowRequestError(
  method: Parameters<RestApiRequest>[0],
  path: string,
): (error: unknown) => never {
  return (error) => {
    const status = statusOf(error);
    throw Object.assign(
      // Without the query string: it may hold searches or emails.
      new Error(
        errorMessage(error, `${status ?? ''} ${method} ${path.split('?')[0]}`),
      ),
      { status },
    );
  };
}

/**
 * Wraps an app's request so it fails with plone.restapi's message and the
 * status, as `rethrowRequestError` does. Resolves exactly as `send` does.
 * Both panels' plone.restapi mappings use it.
 */
export function wrapRequest(send: RestApiRequest): RestApiRequest {
  return <T>(
    method: Parameters<RestApiRequest>[0],
    path: string,
    options?: Parameters<RestApiRequest>[2],
  ) => send<T>(method, path, options).catch(rethrowRequestError(method, path));
}

/**
 * `path` with a query string built from `entries`, for parameters that repeat
 * (`groups-filter:list`), which `RestApiRequest.params` can't express. Keys and
 * values are encoded with `encodeURIComponent`; entries whose value is
 * `undefined` or `null` are skipped; appends with `&` when `path` already has
 * a `?`; returns `path` unchanged when nothing is left.
 */
export function withQuery(
  path: string,
  entries: ReadonlyArray<
    readonly [string, string | number | boolean | null | undefined]
  >,
): string {
  const query = entries
    .filter(([, value]) => value !== undefined && value !== null)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join('&');
  if (!query) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${query}`;
}
