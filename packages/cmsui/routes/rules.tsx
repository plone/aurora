import {
  useLoaderData,
  type LinksFunction,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import { ploneContentContext } from '@plone/react-router/context';
import { PlaceRulesPage } from '@plone/controlpanels';
import { Plug } from '@plone/layout/components/Pluggable';
import { Container } from '@plone/quanta';
import toastStylesheet from '@plone/components/src/styles/basic/Toast.css?url';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import ContentRulesProviders from '../components/ContentRules/ContentRulesProviders';
import {
  CONTENT_RULES_PATH,
  placeRulesHref,
} from '../helpers/contentRulesPath';

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: toastStylesheet },
];

export async function loader({
  request,
  params,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  return {
    path: `/${params['*'] || ''}`,
    title: context.get(ploneContentContext).title,
  };
}

/**
 * The content rules of a folder, `/@@rules/{path}`, from the toolbar. It's
 * the same data as the content rules control panel, from the folder's side.
 */
export default function Rules() {
  const place = useLoaderData<typeof loader>();
  return (
    <main>
      <Plug pluggable="toolbar-top" id="button-back">
        <ToolbarBackButton href={place.path} />
      </Plug>
      <Container width="default" className="route-controlpanel py-6">
        <ContentRulesProviders>
          <PlaceRulesPage
            key={place.path}
            place={place}
            basePath={CONTENT_RULES_PATH}
            placeHref={placeRulesHref}
          />
        </ContentRulesProviders>
      </Container>
    </main>
  );
}
