import {
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import { UndoControlPanel } from '@plone/controlpanels';
import { Plug } from '@plone/layout/components/Pluggable';
import { Container } from '@plone/quanta';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import UndoProviders from '../components/Undo/UndoProviders';

const SITE_SETUP = '/@@controlpanel';

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  return null;
}

/**
 * The Undo control panel, `/@@controlpanel/undo`. The screen comes from
 * `@plone/controlpanels`, which also runs in Volto.
 */
export default function UndoControlPanelRoute() {
  return (
    <main className="route-undo">
      <Plug pluggable="toolbar-top" id="button-back">
        <ToolbarBackButton href={SITE_SETUP} />
      </Plug>
      <Container
        width="default"
        className={`
          route-controlpanel px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <UndoProviders>
          <UndoControlPanel siteSetupHref={SITE_SETUP} />
        </UndoProviders>
      </Container>
    </main>
  );
}
