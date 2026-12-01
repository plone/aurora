import { useTranslation } from 'react-i18next';
import {
  data,
  RouterContextProvider,
  type LoaderFunctionArgs,
} from 'react-router';
import { ploneClientContext } from '@plone/aurora/app/middleware.server';
import Sitemap from '@plone/layout/components/Sitemap/Sitemap';
import { Container } from '@plone/quanta';
import type { NavigationResponse } from '@plone/types';
import { flattenToAppURL } from '@plone/helpers';
import DocumentTitle from '@plone/layout/components/DocumentTitle/DocumentTitle';

export const handle = {
  bodyClass: 'sitemap-route',
};

export async function loader({
  params,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const cli = context.get(ploneClientContext);

  // TODO path for getNavigation
  const path = `/${params['*'] || ''}`;
  const depth = 3; // TODO: make this configurable

  try {
    return {
      sitemapnavigation: flattenToAppURL(
        (await cli.getNavigation({ path, depth })).data,
      ),
    };
  } catch (error: any) {
    throw data('Sitemap / Navigation Not Found', {
      status: typeof error.status === 'number' ? error.status : 500,
    });
  }
}

export const meta = () => {
  return [{ title: 'Sitemap' }];
};

interface SitemapRouteProps {
  loaderData: {
    sitemapnavigation: NavigationResponse;
  };
}

export default function SitemapRoute({ loaderData }: SitemapRouteProps) {
  const { t } = useTranslation();
  const { sitemapnavigation } = loaderData;

  return (
    <div className="content-area">
      <Container
        width="default"
        className="route-sitemap default-container-width"
      >
        <DocumentTitle>{t('publicui.sitemap')}</DocumentTitle>
        <Sitemap items={sitemapnavigation.items} />
      </Container>
    </div>
  );
}
