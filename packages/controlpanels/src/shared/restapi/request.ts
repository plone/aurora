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
  options?: {
    /** Sent as JSON, but a `FormData`, which is sent as it is. */
    data?: unknown;
    params?: Record<string, string>;
    headers?: Record<string, string>;
  },
) => Promise<T>;

/** The status of a failed request, from what a `RestApiRequest` rejects with. */
export function statusOf(error: unknown): number | undefined {
  return Number((error as { status?: number })?.status) || undefined;
}

/** The body of a failed request, as `@plone/client` (`data`) or superagent (`response.body`) give it. */
export function bodyOf(error: unknown): unknown {
  const failure = error as { data?: unknown; response?: { body?: unknown } };
  return failure?.data ?? failure?.response?.body;
}

/**
 * Leaves out the query string of every path in `text`: it may hold searches
 * or emails. Only a `?...` that follows a path segment goes ("Are you sure?"
 * stays).
 */
function withoutQuery(text: string): string {
  return text.replace(/(\/[^\s?#"'<>]*)\?[^\s#"'<>)]*/g, '$1');
}

/**
 * The message of a plone.restapi error, for the UI: from the body, as
 * `@plone/client` (`data`) or superagent (`response.body`) give it. Query
 * strings are left out of it: they may hold searches or emails.
 */
export function errorMessage(error: unknown, fallback: string): string {
  const failure = error as { message?: string };
  const body = bodyOf(error) as
    { message?: string; error?: { message?: string } } | undefined;
  return withoutQuery(
    body?.message || body?.error?.message || failure?.message || fallback,
  );
}

/**
 * Wraps an app's request so it fails with plone.restapi's message and the
 * status: rejects with an `Error` whose `message` is `errorMessage(error,
 * fallback)`, whose `status` is `statusOf(error)` and whose `data` is the body. The fallback is
 * `GET /path failed (404)` (method, path, status) without the query string of `path`, which may
 * hold searches or emails, so they never reach an error shown or copied in
 * the UI.
 * Resolves exactly as `send` does. Both panels' plone.restapi mappings use it.
 */
export function wrapRequest(send: RestApiRequest): RestApiRequest {
  return <T>(
    method: Parameters<RestApiRequest>[0],
    path: string,
    options?: Parameters<RestApiRequest>[2],
  ) =>
    send<T>(method, path, options).catch((error: unknown) => {
      const status = statusOf(error);
      throw Object.assign(
        // Without the query string: it may hold searches or emails.
        new Error(
          errorMessage(
            error,
            `${method.toUpperCase()} ${path.split('?')[0]} failed${
              status ? ` (${status})` : ''
            }`,
          ),
        ),
        { status, data: bodyOf(error) },
      );
    });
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
