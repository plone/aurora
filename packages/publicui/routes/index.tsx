/**
 * layout of @plone/publicui
 */
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  useLoaderData,
  useFetcher,
  useLocation,
  useMatches,
  useNavigate,
  type UIMatch,
  type LinksFunction,
  type MetaFunction,
  type LoaderFunctionArgs,
  RouterContextProvider,
} from 'react-router';
import { useRef } from 'react';
import { ScrollRestoration } from '@plone/layout/components/ScrollRestoration/ScrollRestoration';
import { useTranslation } from 'react-i18next';
import {
  Link,
  RouterProvider as RACRouterProvider,
} from 'react-aria-components';
import {
  ploneLocaleContext,
  ploneContentContext,
  ploneClientContext,
  ploneSiteContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { PersonalTools } from '@plone/layout/components/Toolbar/PersonalTools/PersonalTools';
import { MoreMenu } from '@plone/layout/components/Toolbar/MoreMenu/MoreMenu';
import { ContentTypesMenu } from '@plone/layout/components/Toolbar/ContentTypesMenu/ContentTypesMenu';
import { getMoreMenuData } from '@plone/layout/helpers/moreMenu';
import { FolderIcon } from '@plone/icons';
import Pencil from '@plone/icons/svg/pencil.svg?react';
import { useSessionRenewal } from '@plone/layout/helpers/useSessionRenewal';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import Toolbar from '@plone/layout/components/Toolbar/Toolbar';
import SkipLinks from '@plone/layout/slots/SkipLinks/SkipLinks';
import {
  canViewContents,
  getLockHolder,
  shouldShowToolbar,
} from '@plone/layout/helpers';
import { Plug, PluggablesProvider } from '@plone/layout/components/Pluggable';
import PortalScope from '@plone/layout/components/PortalScope/PortalScope';
import clsx from 'clsx';
import { getContentMetaTags } from '../helpers/contentMetaTags';
import config from '@plone/registry';

import styles from '@plone/layout/slots/App/App.module.css';
import stylesheet from '@plone/registry/styles/publicui.css?url';
import { iconLinks } from '@plone/layout/helpers/iconLinks';

export const meta: MetaFunction = (args) => {
  const loaderData = args.loaderData as
    Awaited<ReturnType<typeof loader>> | undefined;
  if (!loaderData?.content) {
    return [];
  }

  return getContentMetaTags({
    content: loaderData.content,
    site: loaderData.site,
    publicURL: loaderData.publicURL,
    multilingual: loaderData.multilingual,
  });
};

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: stylesheet },
  ...iconLinks,
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,100..900;1,100..900&display=swap',
  },
];

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const locale = context.get(ploneLocaleContext);
  const content = context.get(ploneContentContext);
  const user = context.get(ploneUserContext);
  const site = context.get(ploneSiteContext);
  const multilingual = !!site?.features?.multilingual;
  const cli = context.get(ploneClientContext);
  const moreData = await getMoreMenuData(cli, content);
  return {
    content,
    moreData,
    multilingual,
    // What the head tags need of the site, and the origin that the visitor
    // reached it at, for their absolute URLs, as the sitemap has them.
    site: site && {
      'plone.site_title': site['plone.site_title'],
      'plone.default_language': site['plone.default_language'],
    },
    publicURL: new URL(request.url).origin,
    user: user && {
      id: user.id,
      username: user.username,
      fullname: user.fullname,
      email: user.email,
      portrait: (user.portrait as string | null)
        ? `/@portrait/${encodeURIComponent(user.id)}`
        : null,
    },
    cssLayers: config.settings.cssLayers,
    locale,
  };
}

export default function Index() {
  useSessionRenewal();
  const location = useLocation();
  const { content, locale, user, moreData, multilingual } =
    useLoaderData<typeof loader>();
  const moreFetcher = useFetcher();
  const { i18n } = useTranslation();
  const appSlotRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  // The URL of a file (see `getItemHref`), or of an event's calendar file,
  // isn't a page of the app: the browser opens or downloads it, not the router.
  const navigateTo: typeof navigate = (to: any, options?: any) =>
    typeof to === 'string' &&
    /\/(@@(download|display-file)\/|ics_view$)/.test(to)
      ? window.location.assign(to)
      : navigate(to, options);
  const matches = useMatches() as UIMatch<unknown, { bodyClass: string }>[];
  const routesBodyClasses = matches
    .filter((match) => match.handle?.bodyClass)
    .map((match) => match.handle?.bodyClass);
  const contentLanguage = (content.language as { token?: string } | undefined)
    ?.token;

  const hasContent =
    matches.filter(
      (match) => match.id === 'content' || match.id === 'content-index',
    ).length > 0;

  const showToolbar = shouldShowToolbar(content);

  return (
    <html
      lang={contentLanguage || locale || 'en'}
      data-locale={locale}
      dir={i18n.dir()}
      data-mode
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="mobile-web-app-capable" content="yes" />
        <Meta />
        <Links />
      </head>
      <body
        className={clsx(routesBodyClasses, {
          'with-toolbar': showToolbar,
        })}
      >
        {/* We pre-define here the @layer before tailwind does, adding our own layers in a React 19 managed <link> tag */}
        <link rel="stylesheet" href="/@layers.css" precedence="first" />
        <SkipLinks />
        <RACRouterProvider navigate={navigateTo}>
          <PluggablesProvider>
            {showToolbar && (
              <Plug
                pluggable="toolbar-bottom"
                id="personal-tools"
                // @ts-expect-error Plug's JavaScript declaration infers never[]
                dependencies={[user, content?.['@components']?.actions]}
              >
                <PersonalTools
                  user={user}
                  actions={content?.['@components']?.actions}
                />
              </Plug>
            )}
            {hasContent && (
              <>
                <Plug
                  pluggable="toolbar-top"
                  id="button-edit"
                  // @ts-expect-error this is currently typed as never[]
                  dependencies={[location.pathname]}
                >
                  <Link
                    className="primary"
                    aria-label="Edit"
                    href={`/@@edit${location.pathname.replace(/^\/$/, '')}`}
                  >
                    <Pencil />
                  </Link>
                </Plug>
                {canViewContents(content) && (
                  <Plug
                    pluggable="toolbar-top"
                    id="button-contents"
                    // @ts-expect-error this is currently typed as never[]
                    dependencies={[location.pathname]}
                  >
                    <Link
                      aria-label="Contents"
                      href={`/@@contents${location.pathname.replace(/^\/$/, '')}`}
                    >
                      <FolderIcon />
                    </Link>
                  </Plug>
                )}
                <Plug
                  pluggable="toolbar-top"
                  id="button-add"
                  // @ts-expect-error this is currently typed as never[]
                  dependencies={[location.pathname]}
                >
                  <ContentTypesMenu
                    content={content}
                    path={location.pathname}
                  />
                </Plug>
                <Plug
                  pluggable="toolbar-top"
                  id="button-more"
                  dependencies={
                    [
                      content,
                      moreData,
                      multilingual,
                      location.pathname,
                    ] as never[]
                  }
                >
                  <MoreMenu
                    content={content}
                    path={location.pathname}
                    actions={content?.['@components']?.actions}
                    workflow={moreData.workflow}
                    layouts={moreData.layouts}
                    multilingual={multilingual}
                    lockedBy={getLockHolder(content.lock, user?.id)?.name}
                    onChange={(operation, value) =>
                      moreFetcher.submit(
                        { path: location.pathname, operation, value },
                        { method: 'post', action: '/@more-menu' },
                      )
                    }
                  />
                </Plug>
              </>
            )}
            {showToolbar && <Toolbar />}
            <div id="app-shell">
              <PortalScope containerRef={appSlotRef}>
                <div ref={appSlotRef} className={clsx(styles.app, 'app-slot')}>
                  <header
                    id="header"
                    className="header-slot"
                    data-surface="header"
                  >
                    <SlotRenderer
                      name="header"
                      content={content}
                      location={location}
                    />
                  </header>
                  <main id="main" tabIndex={-1} className="main-slot">
                    <Outlet />
                  </main>
                  <footer id="footer" data-surface="footer" tabIndex={-1}>
                    <SlotRenderer
                      name="footer"
                      content={content}
                      location={location}
                    />
                  </footer>
                </div>
              </PortalScope>
            </div>
          </PluggablesProvider>
        </RACRouterProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
