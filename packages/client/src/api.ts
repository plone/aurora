import type { PloneClientConfig } from './validation/config';
import qs from 'query-string';
import debugFactory from 'debug';

const debug = debugFactory('plone-client');

export type ApiRequestParams = {
  config: PloneClientConfig;
  params?: any;
  data?: any;
  type?: any;
  headers?: any;
  checkUrl?: boolean;
  raw?: boolean;
  /**
   * `0` returns a redirect as an error with its `location`, instead of
   * following it. Any other value follows redirects.
   */
  maxRedirects?: number;
};

export type ApiResponse<T = any> = {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: T;
};

export type ApiError = {
  status: number | string;
  data?: any;
  location?: string;
};

const APISUFFIX = '/++api++';

export function getBackendURL(
  apiPath: string,
  apiSuffix: string | undefined,
  path: string,
) {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const adjustedPath = path[0] !== '/' ? `/${path}` : path;

  return `${apiPath}${apiSuffix ?? APISUFFIX}${adjustedPath}`;
}

function withQueryString(url: string, params: unknown) {
  if (!params || typeof params !== 'object') return url;
  const query = qs.stringify(params as Record<string, any>, {
    arrayFormat: 'colon-list-separator',
  });
  if (!query) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${query}`;
}

// Bodies that `fetch` sends as they are. Anything else that is an object is
// sent as JSON.
function isRawBody(data: unknown) {
  return (
    typeof data === 'string' ||
    (typeof FormData !== 'undefined' && data instanceof FormData) ||
    (typeof URLSearchParams !== 'undefined' &&
      data instanceof URLSearchParams) ||
    (typeof Blob !== 'undefined' && data instanceof Blob) ||
    (typeof ReadableStream !== 'undefined' && data instanceof ReadableStream) ||
    data instanceof ArrayBuffer ||
    ArrayBuffer.isView(data)
  );
}

export type FetchRequest = {
  url: string;
  init: RequestInit;
};

/** The URL and the `fetch` options of a request. */
export function fetchRequestAdapter(
  method: string,
  path: string,
  options: ApiRequestParams,
): FetchRequest {
  const { config, params, data, maxRedirects, headers = {} } = options;
  const upperMethod = method.toUpperCase();

  const requestHeaders = new Headers({ Accept: 'application/json' });
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (value !== undefined && value !== null) {
      requestHeaders.set(name, String(value));
    }
  }
  if (config.token) {
    requestHeaders.set('Authorization', `Bearer ${config.token}`);
  }

  let body: BodyInit | undefined;
  if (
    data !== undefined &&
    data !== null &&
    upperMethod !== 'GET' &&
    upperMethod !== 'HEAD'
  ) {
    if (isRawBody(data)) {
      body = data as BodyInit;
      // `fetch` sets the multipart boundary itself.
      if (typeof FormData !== 'undefined' && data instanceof FormData) {
        requestHeaders.delete('Content-Type');
      }
    } else {
      body = JSON.stringify(data);
      if (!requestHeaders.has('Content-Type')) {
        requestHeaders.set('Content-Type', 'application/json');
      }
    }
  }

  const init: RequestInit = {
    method: upperMethod,
    headers: requestHeaders,
    body,
    redirect: maxRedirects === 0 ? 'manual' : 'follow',
  };

  const url = withQueryString(
    getBackendURL(config.apiPath, config.apiSuffix, path),
    params,
  );

  debug({ url, method: upperMethod });

  return { url, init };
}

function headersToObject(headers: Headers) {
  const result: Record<string, string> = {};
  headers.forEach((value, name) => {
    result[name] = value;
  });
  return result;
}

const TEXT_TYPES = /json|^text\/|xml|javascript|x-www-form-urlencoded/;

async function parseBody(response: Response) {
  if (response.status === 204 || response.status === 304) return '';
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType && !TEXT_TYPES.test(contentType)) {
    // Files, images and other binary responses.
    return response.blob();
  }
  const text = await response.text();
  if (!text) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function redirectLocation(
  config: PloneClientConfig,
  response: Response,
): string | undefined {
  const location = response.headers.get('location');
  if (!location) return undefined;
  return location
    .replaceAll(`${config.apiPath}${config.apiSuffix ?? APISUFFIX}`, '')
    .replace(/\?.*$/, '');
}

function networkErrorCode(error: unknown): string {
  const cause = (error as { cause?: { code?: unknown } })?.cause;
  if (cause && typeof cause.code === 'string') return cause.code;
  const code = (error as { code?: unknown })?.code;
  if (typeof code === 'string') return code;
  if ((error as { name?: unknown })?.name === 'AbortError') {
    return 'ERR_CANCELED';
  }
  return 'ERR_NETWORK';
}

export async function apiRequest(
  method: string,
  path: string,
  options: ApiRequestParams,
): Promise<ApiResponse> {
  const { url, init } = fetchRequestAdapter(method, path, options);

  let response: Response;
  try {
    response = await fetch(url, init);
    // Browsers hide the target of a redirect that isn't followed, so there is
    // no location to report: follow it instead.
    if (response.type === 'opaqueredirect') {
      response = await fetch(url, { ...init, redirect: 'follow' });
    }
  } catch (error) {
    debug(error);
    const rejection: ApiError = {
      status: networkErrorCode(error),
      data: undefined,
      location: undefined,
    };
    throw rejection;
  }

  const data = await parseBody(response);

  if (response.status >= 200 && response.status < 300) {
    return {
      status: response.status,
      statusText: response.statusText,
      headers: headersToObject(response.headers),
      data,
    };
  }

  debug({ url, status: response.status, data });
  const rejection: ApiError = {
    status: response.status,
    data,
    location:
      response.status >= 300 && response.status < 400
        ? redirectLocation(options.config, response)
        : undefined,
  };
  throw rejection;
}
