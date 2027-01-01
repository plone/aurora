import { jwtDecode } from 'jwt-decode';
import { data, redirect, type MiddlewareFunction } from 'react-router';
import { flattenToAppURL } from '@plone/helpers';
import { getAuthFromRequest, getPloneClientClass } from '@plone/react-router';
import {
  ploneAuthRefusedContext,
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { getLockHolder } from '@plone/layout/helpers';
import config from '@plone/registry';
import type PloneClient from '@plone/client';
import type {
  ContentExpander,
  ContentExpandParams,
  LockInfo,
} from '@plone/types';
import installServer from './config/server.server';
import { migrateContent } from './config/server/content-migrations.server';

// The request contexts and the client class live in `@plone/react-router`, so
// add-ons can import them without importing the app. They are re-exported
// here for add-ons that still import them from the app.
// TODO: remove the re-exports once no add-on imports them from here.
export {
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
  ploneUserContext,
  ploneAuthRefusedContext,
  getPloneClientClass,
};

/**
 * Where the site root sends a visitor on a multilingual site: the default
 * language root — what Plone's language-switcher view on the site root and
 * Volto's MultilingualRedirector do. The root is managed through its
 * contents view, never visited. The target is the site's default language,
 * not the negotiated interface locale (the locale says nothing about the
 * content tree), and only a language token is accepted as a target.
 */
export function multilingualRootRedirect(
  pathname: string,
  site: Awaited<ReturnType<PloneClient['getSite']>>['data'] | undefined,
): string | undefined {
  if (pathname !== '/' || !site?.features?.multilingual) return undefined;
  const language = site['plone.default_language'];
  return typeof language === 'string' &&
    /^[a-z]{2,3}(-[a-z]{2,4})?$/.test(language)
    ? `/${language}`
    : undefined;
}

/**
 * Where a 401 sends a visitor who is not signed in: the login page, with the
 * requested path as `return_url`, as Volto's Unauthorized view does. No
 * redirect when the request is for the login page itself — the root
 * middleware runs for `/login` with an empty splat, and on a site whose root
 * is private that would loop.
 */
export function unauthorizedLoginRedirect(
  path: string,
  pathname: string = path,
): string | undefined {
  if (pathname === '/login') return undefined;
  return `/login?return_url=${encodeURIComponent(path)}`;
}

function getAuthorizedResourceHeaders(
  request: Request,
  token?: string,
): HeadersInit {
  const headers = new Headers(request.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.delete('Authorization');
  }

  return headers;
}

/**
 * Whether a route pattern names a resource: one of its segments starts with
 * a single `@`, like `@search/*` or `@@contents/@delete/*`. Views use `@@`.
 */
export function isResourcePattern(pattern: string) {
  return pattern.split('/').some((segment) => /^@(?!@)/.test(segment));
}

/**
 * The version of the content that a request asks for: the number in the
 * `version` query parameter of a public page, as in the history's "View this
 * revision". The views (`@@edit`) always get the current content: editing an
 * old version would overwrite the current one.
 */
export function getRequestedVersion(pattern: string, url: URL) {
  if (pattern.split('/').some((segment) => segment.startsWith('@'))) {
    return undefined;
  }
  const version = url.searchParams.get('version');
  return version && /^\d+$/.test(version) ? version : undefined;
}

// Resource routes on well-known paths, which keep their conventional names
// instead of `@`-prefixed ones: the health check, `robots.txt`, the
// sitemaps and the web app manifest.
const WELL_KNOWN_PATTERNS = [
  'ok',
  'robots.txt',
  'sitemap.xml.gz',
  'sitemap-index.xml',
  'sitemap.xml',
  'site.webmanifest',
];

/**
 * Whether the route matched by a request doesn't need the Plone content,
 * site and user: resource routes (see `isResourcePattern`) and the routes on
 * well-known paths (the health check, `robots.txt`, the sitemaps and the web
 * app manifest) don't,
 * any other route does.
 */
export function routeSkipsContent(pattern: string) {
  return (
    WELL_KNOWN_PATTERNS.includes(pattern.replace(/^\/+/, '')) ||
    isResourcePattern(pattern)
  );
}

// Module-level, so the configuration is applied once per process. During
// development, editing the configuration re-evaluates this module through
// HMR, which resets the flag and applies the new configuration.
let serverConfigInstalled = false;

export const installServerMiddleware: MiddlewareFunction<Response> = async (
  { request, context },
  next,
) => {
  if (serverConfigInstalled) return;
  installServer();
  serverConfigInstalled = true;
};

export const PloneClientMiddleware: MiddlewareFunction<Response> = async (
  { request, context },
  next,
) => {
  const token = await getAuthFromRequest(request);

  const PloneClient = getPloneClientClass();

  const cli = PloneClient.initialize({
    apiPath: config.settings.apiPath,
    token,
  });

  context.set(ploneClientContext, cli);
};

export const otherResources: MiddlewareFunction<Response> = async (
  { request, params, context },
  next,
) => {
  const path = `/${params['*'] || ''}`;

  // Ignore requests for some specific paths
  if (/.well-known\/appspecific\/com.chrome.devtools.json/.test(path)) {
    throw Response.json({});
  }

  if (
    /^https?:\/\//.test(path) ||
    /^favicon.ico\/\//.test(path) ||
    /expand/.test(path) ||
    /^\/assets/.test(path) ||
    /\.(css|css\.map)$/.test(path)
  ) {
    // eslint-disable-next-line no-console
    console.log('matched path not fetched', path);
    throw data('Content Not Found', { status: 404 });
  }
};

/** The images that the pages show. */
const IMAGE_PATH = /\/(@@images|@@site-logo|@portrait)\//;
/**
 * The files that a link opens or downloads. `ics_view` is the calendar file of
 * an event, or of the events in a folder.
 */
const FILE_PATH = /\/(@@download|@@display-file)(\/|$)|\/ics_view$/;

/**
 * Passes the images and files of the backend on, with the headers that the
 * backend sends: they also decide whether a browser may show a file, or has to
 * download it.
 */
export const getAPIResourceWithAuth: MiddlewareFunction<Response> = async (
  { request, params },
  next,
) => {
  const path = `/${params['*'] || ''}`;
  const isFile = FILE_PATH.test(path);

  if (isFile || IMAGE_PATH.test(path)) {
    const token = await getAuthFromRequest(request);
    const url = `${config.settings.apiPath}${path}`;
    const resourceHeaders = (authToken?: string) => {
      const headers = new Headers(
        getAuthorizedResourceHeaders(request, authToken),
      );
      // For a request that accepts JSON, Plone answers with the same file, but
      // with a 401 instead of the login page of Classic UI. The REST API's
      // portrait endpoint needs it too.
      headers.set('Accept', 'application/json');
      // `fetch` unpacks a compressed answer, and keeps the headers that say
      // that it's compressed.
      headers.set('Accept-Encoding', 'identity');
      return headers;
    };
    const response = await fetch(url, {
      method: 'GET',
      headers: resourceHeaders(token),
    });

    if (token && response.status === 401) {
      const anonymousResponse = await fetch(url, {
        method: 'GET',
        headers: resourceHeaders(),
      });

      if (anonymousResponse.ok) {
        return new Response(anonymousResponse.body, {
          status: anonymousResponse.status,
          statusText: anonymousResponse.statusText,
          headers: anonymousResponse.headers,
        });
      }
    }

    // Without a file to open, a link leads to a page: `fetchPloneContent` sends
    // the visitor to the login page, or tells that they can't see the file.
    if (isFile && response.status === 401) return;
    if (isFile && response.status === 404) {
      throw data('Content Not Found', { status: 404 });
    }

    return response;
  }
};

/**
 * Splits a request path into a content path and a `contentResource` utility
 * below it: `/news/@blocks-schema/teaser` gives `/news`, `@blocks-schema`
 * and `teaser`. The first `@`-prefixed segment after the content path that
 * names a registered utility wins. Returns undefined when none matches.
 */
export function matchContentResource(path: string) {
  const segments = path.split('/').filter(Boolean);

  for (let index = 1; index < segments.length; index++) {
    const name = segments[index];
    if (!/^@(?!@)/.test(name)) continue;
    const utility = config.getUtility({ name, type: 'contentResource' });
    if (!utility.method) continue;

    return {
      method: utility.method,
      path: `/${segments.slice(0, index).join('/')}`,
      subpath: segments.slice(index + 1).join('/') || undefined,
    };
  }
}

/**
 * Answers the requests for a resource below a content path, like
 * `/news/@blocks-schema`, with the `contentResource` utility named after the
 * resource. React Router can't match a route below a splat, so they are
 * handled here, before the content of the path is fetched.
 */
export const contentResourceMiddleware: MiddlewareFunction<Response> = async ({
  request,
  params,
}) => {
  const match = matchContentResource(`/${params['*'] || ''}`);
  if (!match) return;

  return match.method({
    request,
    path: match.path,
    subpath: match.subpath,
  });
};

function matchesExpanderPath(path: string, match: string) {
  const prefix = match.replace(/\/+$/, '');
  return prefix === '' || path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * The expanders that apply to the content request of `path`. Expanders
 * flagged `authenticated` apply only to signed-in users.
 */
function getMatchingExpanders(path: string, authenticated: boolean) {
  return (config.settings.apiExpanders ?? []).filter(
    (expander): expander is ContentExpander =>
      // Volto-shaped expanders (`GET_CONTENT`) do not apply to Plone Aurora.
      'expand' in expander &&
      (!expander.authenticated || authenticated) &&
      matchesExpanderPath(path, expander.match),
  );
}

/**
 * Returns the components to expand in the content request of `path`, as
 * declared in `config.settings.apiExpanders` (see `defaultApiExpanders` in
 * `config/server.server.ts` for the core ones). Expanders flagged
 * `authenticated` apply only to signed-in users, so that anonymous requests,
 * and their cache keys, stay unchanged.
 */
export function getContentExpand(path: string, authenticated: boolean) {
  const expand: string[] = [];

  for (const expander of getMatchingExpanders(path, authenticated)) {
    for (const name of expander.expand) {
      if (!expand.includes(name)) expand.push(name);
    }
  }

  return expand;
}

/**
 * Returns the parameters of the expanded components in the content request of
 * `path`, from the same expanders as `getContentExpand`, or `undefined` if
 * they set none. When several expanders set the same parameter, lists are
 * merged without duplicates, and otherwise the last value wins.
 */
export function getContentExpandParams(
  path: string,
  authenticated: boolean,
): ContentExpandParams | undefined {
  const params = new Map<
    keyof ContentExpandParams,
    ContentExpandParams[keyof ContentExpandParams]
  >();

  for (const { params: own } of getMatchingExpanders(path, authenticated)) {
    for (const [key, value] of Object.entries(own ?? {})) {
      const name = key as keyof ContentExpandParams;
      const previous = params.get(name);
      params.set(
        name,
        Array.isArray(value)
          ? [
              ...new Set([
                ...(Array.isArray(previous) ? previous : []),
                ...value,
              ]),
            ]
          : value,
      );
    }
  }

  return params.size > 0 ? Object.fromEntries(params) : undefined;
}

/**
 * Gives back the `edit` action of an item that someone else is editing. Plone
 * withdraws it while the item is locked, also from the users who may edit it,
 * and with it they would lose the toolbar, and the edit view that tells them
 * who has the lock.
 *
 * Only a request that needs the permission tells whether the user has it. On
 * a locked item, asking for the lock changes nothing: Plone answers with the
 * lock that exists.
 *
 * The lock of an original with a working copy is another matter: its changes
 * belong in the working copy, so it stays without the action.
 */
export async function restoreEditAction(
  cli: PloneClient,
  content: Awaited<ReturnType<PloneClient['getContent']>>['data'],
  path: string,
  userId: string,
) {
  const actions = content['@components']?.actions?.object;
  const lock: Partial<LockInfo> | undefined = content.lock;
  if (
    !userId ||
    !actions ||
    actions.some((action) => action.id === 'edit') ||
    !getLockHolder(lock, userId) ||
    lock?.name === 'iterate.lock'
  ) {
    return;
  }

  try {
    const { data: current } = await cli.createLock({ path, data: {} });
    // The other user has just finished: don't keep the lock.
    if (current.creator === userId) await cli.deleteLock({ path, data: {} });
    actions.push({
      id: 'edit',
      title: 'Edit',
      icon: '',
      url: `${content['@id']}/edit`,
    });
  } catch {
    // The user can't edit the item.
  }
}

/**
 * Whether a request submits something, such as a content form. A submission
 * without a valid session never leaves for the login page, or for the target
 * of a Link, from the middleware: the redirect would discard what the form
 * holds. Its action checks the session and answers the form.
 */
const isSubmission = (request: Request) =>
  !['GET', 'HEAD'].includes(request.method);

export const fetchPloneContent: MiddlewareFunction<Response> = async (
  { request, params, context, pattern, url },
  next,
) => {
  if (routeSkipsContent(pattern)) return;

  const token = await getAuthFromRequest(request);

  let cli = context.get(ploneClientContext);

  const path = `/${params['*'] || ''}`;
  // The request's path as the router matched it (a `.data` suffix already
  // stripped) — not the splat, which is empty for /login as well as for /.
  const requestURL = url ?? new URL(request.url);
  const pathname = requestURL.pathname;
  const version = getRequestedVersion(pattern, requestURL);

  let userId = '';
  let tokenExpired = false;
  if (token) {
    try {
      const decodedToken = jwtDecode<{
        sub: string;
        exp: number;
        fullname: string | null;
      }>(token);
      userId = decodedToken.sub || '';
      tokenExpired =
        typeof decodedToken.exp === 'number' &&
        decodedToken.exp * 1000 < Date.now();
    } catch {}
  }

  const expand = getContentExpand(path, !!userId);
  const expandParams = getContentExpandParams(path, !!userId);

  // Plone answers 401 both for a page that the user may not see and for a token
  // that it no longer accepts. Users can always read themselves, so only the
  // latter gives a 401 here.
  let isRefused = !!token && (tokenExpired || !userId);
  const userRequest = userId
    ? cli.getUser({ id: userId }).catch((error: any) => {
        if (error?.status === 401) isRefused = true;
        return null;
      })
    : null;

  const setPloneContext = (
    content: Awaited<ReturnType<PloneClient['getContent']>>,
    site: Awaited<ReturnType<PloneClient['getSite']>>,
    user: Awaited<ReturnType<PloneClient['getUser']>>['data'] | null,
  ) => {
    migrateContent(content.data);

    context.set(ploneContentContext, flattenToAppURL(content.data));
    context.set(ploneSiteContext, flattenToAppURL(site.data));
    context.set(ploneUserContext, user);
  };

  try {
    const [content, site, user] = await Promise.all([
      cli.getContent({
        path,
        ...(version && { version }),
        expand,
        ...(expandParams && { expandParams }),
      }),
      cli.getSite(),
      userRequest,
    ]);

    if (!isRefused) {
      await restoreEditAction(cli, content.data, path, userId);
    }
    setPloneContext(content, site, user?.data ?? null);
    context.set(ploneAuthRefusedContext, isRefused);

    // On a multilingual site the root is managed, not visited: a request
    // for / — a full load or a client-side navigation — goes to the default
    // language root.
    const rootRedirect = multilingualRootRedirect(pathname, site.data);
    if (rootRedirect) return redirect(rootRedirect);
  } catch (error: any) {
    if (error.status >= 300 && error.status < 400 && error.location) {
      return redirect(error.location, {
        status: error.status,
      });
    }
    if (token && error?.status === 401) {
      const PloneClient = getPloneClientClass();
      cli = PloneClient.initialize({
        apiPath: config.settings.apiPath,
      });
      context.set(ploneClientContext, cli);

      const anonymousExpandParams = getContentExpandParams(path, false);

      try {
        const [content, site] = await Promise.all([
          cli.getContent({
            path,
            ...(version && { version }),
            expand: getContentExpand(path, false),
            ...(anonymousExpandParams && {
              expandParams: anonymousExpandParams,
            }),
          }),
          cli.getSite(),
        ]);

        setPloneContext(content, site, null);
        context.set(ploneAuthRefusedContext, true);

        // The same root rule after the anonymous retry.
        const rootRedirect = multilingualRootRedirect(pathname, site.data);
        if (rootRedirect) return redirect(rootRedirect);
        return;
      } catch (anonymousError: any) {
        await userRequest;
        context.set(ploneAuthRefusedContext, isRefused);
        if (isSubmission(request) && anonymousError?.status === 401) return;
        // A refused token is no sign-in at all: the visitor logs in again and
        // comes back here. A user without permission keeps the 401 page.
        const loginRedirect =
          isRefused && anonymousError?.status === 401
            ? unauthorizedLoginRedirect(path, pathname)
            : undefined;
        if (loginRedirect) return redirect(loginRedirect);
        throw data('Content Not Found', {
          status:
            typeof anonymousError.status === 'number'
              ? anonymousError.status
              : 500,
        });
      }
    }

    const loginRedirect =
      !token && error?.status === 401
        ? unauthorizedLoginRedirect(path, pathname)
        : undefined;
    if (loginRedirect) {
      if (isSubmission(request)) return;
      return redirect(loginRedirect);
    }

    throw data('Content Not Found', {
      status: typeof error.status === 'number' ? error.status : 500,
    });
  }
};

export const linkMiddleware: MiddlewareFunction<Response> = async (
  { request, context, pattern },
  next,
) => {
  if (routeSkipsContent(pattern) || isSubmission(request)) return;

  const content = context.get(ploneContentContext);

  if (
    content['@type'] === 'Link' &&
    !content['@components'].actions.object.find(
      (action) => action.id === 'edit',
    )
  ) {
    return redirect(content.remoteUrl);
  }
};
