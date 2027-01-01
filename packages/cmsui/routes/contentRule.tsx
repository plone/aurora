import {
  useParams,
  type LinksFunction,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import { RulePage } from '@plone/controlpanels';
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
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  return null;
}

/**
 * A content rule's page, `/@@controlpanel/content-rules/{rule}`. The screens
 * come from `@plone/controlpanels`, which also runs in Volto.
 */
export default function ContentRule() {
  const { rule = '' } = useParams();
  return (
    <main>
      <Plug pluggable="toolbar-top" id="button-back">
        <ToolbarBackButton href={CONTENT_RULES_PATH} />
      </Plug>
      <Container width="default" className="route-controlpanel py-6">
        <ContentRulesProviders>
          <RulePage
            // Each rule starts afresh.
            key={rule}
            id={rule}
            basePath={CONTENT_RULES_PATH}
            placeHref={placeRulesHref}
          />
        </ContentRulesProviders>
      </Container>
    </main>
  );
}
