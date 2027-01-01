import {
  type LinksFunction,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import { RulesList } from '@plone/controlpanels';
import { Plug } from '@plone/layout/components/Pluggable';
import { Container } from '@plone/quanta';
import toastStylesheet from '@plone/components/src/styles/basic/Toast.css?url';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import ContentRulesProviders from '../components/ContentRules/ContentRulesProviders';
import { CONTENT_RULES_PATH } from '../helpers/contentRulesPath';

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: toastStylesheet },
];

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  return null;
}

/**
 * The content rules control panel, `/@@controlpanel/content-rules`. The
 * screens come from `@plone/controlpanels`, which also runs in Volto.
 */
export default function ContentRules() {
  return (
    <main>
      <Plug pluggable="toolbar-top" id="button-back">
        <ToolbarBackButton href="/@@controlpanel" />
      </Plug>
      <Container width="default" className="route-controlpanel py-6">
        <ContentRulesProviders>
          <RulesList
            basePath={CONTENT_RULES_PATH}
            siteSetupHref="/@@controlpanel"
          />
        </ContentRulesProviders>
      </Container>
    </main>
  );
}
