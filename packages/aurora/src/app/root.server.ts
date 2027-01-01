// The server-only part of the app's root route: its middleware and loader.
// The app's `root.tsx` re-exports them, and React Router removes them, and
// this module with them, from the client build.
import {
  data,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import type { RootLoaderData } from '@plone/types';
import config from '@plone/registry';
import {
  getAuthFromRequest,
  getRefusedAuthCookieHeader,
  getTokenExpiration,
  getTokenExpiresIn,
} from '@plone/react-router';
import { i18nextMiddleware, getLocale } from './i18next.server';
import {
  ploneClearAuthCookieContext,
  fetchPloneContent,
  getAPIResourceWithAuth,
  contentResourceMiddleware,
  installServerMiddleware,
  PloneClientMiddleware,
  otherResources,
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
  ploneUserContext,
  linkMiddleware,
} from './middleware.server';
import { sitemapBatchMiddleware } from './sitemap.server';

export const middleware = [
  // Install the configuration first: the i18next middleware reads the
  // supported languages from it.
  installServerMiddleware,
  // The sitemaps `/sitemapN.xml.gz` reach the content route: answer them
  // before anything else, since they need nothing but the backend URL.
  sitemapBatchMiddleware,
  i18nextMiddleware,
  PloneClientMiddleware,
  otherResources,
  getAPIResourceWithAuth,
  contentResourceMiddleware,
  fetchPloneContent,
  linkMiddleware,
];

export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const locale = getLocale(context);

  const cli = context.get(ploneClientContext);
  const content = context.get(ploneContentContext);
  const site = context.get(ploneSiteContext);
  const user = context.get(ploneUserContext);

  const token = await getAuthFromRequest(request);
  const isRefused = context.get(ploneClearAuthCookieContext);
  const expiration =
    token && !isRefused ? getTokenExpiration(token) : undefined;
  const expiresIn = expiration && getTokenExpiresIn(token!);

  const path = `/${params['*'] || ''}`;

  const rootLoaderDataUtilities = config.getUtilities({
    type: 'rootLoaderData',
  });

  const rootContentSubRequests = config.getUtilities({
    type: 'rootContentSubRequest',
  });

  try {
    for (const utility of rootContentSubRequests) {
      await utility.method({
        cli,
        content,
        request,
        path,
        params,
        locale,
      });
    }

    const rootLoaderDataUtilitiesData = await Promise.all([
      ...rootLoaderDataUtilities.map((utility) =>
        utility.method({
          cli,
          content,
          request,
          path,
          params,
          locale,
        }),
      ),
    ]);

    // Add-ons read the root route's data as `RootLoaderData`, so the loader
    // must keep returning that shape.
    const loaderData = {
      content,
      site,
      locale,
      isAuthenticated: user !== null,
      ...(expiresIn && {
        session: { expiresIn, expiresAt: expiration.getTime() / 1000 },
      }),
      // Each `rootLoaderData` utility returns a `{ status, data }` envelope
      // (see `config/types.ts`). Merge each utility's `data` into the root
      // loader data; utilities namespace their `data` to avoid clobbering.
      // TODO: act on `status` (e.g. propagate a non-2xx to the response).
      ...rootLoaderDataUtilitiesData
        .filter((item) => item)
        .reduce(
          (acc, item) => ({
            ...acc,
            ...(item.data as Record<string, unknown>),
          }),
          {},
        ),
    } satisfies RootLoaderData;

    return data(loaderData, {
      headers:
        isRefused && token
          ? { 'Set-Cookie': await getRefusedAuthCookieHeader(token) }
          : undefined,
    });
  } catch (error: any) {
    throw data('Content Not Found', {
      status: typeof error.status === 'number' ? error.status : 500,
    });
  }
}

export type RootLoader = typeof loader;
