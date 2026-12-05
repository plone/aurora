import { RouterContextProvider, type LoaderFunctionArgs } from 'react-router';

import { requireAuthCookie } from '@plone/react-router';
import { UndoControlPanel } from '@plone/controlpanels';

import UndoProviders from '../components/Undo/UndoProviders';
import ControlPanelsWrapper from '../components/ControlPanelsWrapper/ControlPanelsWrapper';

export async function loader({
  request,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  return null;
}

/**
 * The Undo control panel, `/@@controlpanel/undo`. The screen comes from
 * `@plone/controlpanels`, which also runs in Volto.
 */
export default function UndoControlPanelRoute() {
  return (
    <main className="route-undo">
      <ControlPanelsWrapper
        tTitle="controlpanels.undo.title"
        tDescription="controlpanels.undo.description"
      >
        <UndoProviders>
          <UndoControlPanel />
        </UndoProviders>
      </ControlPanelsWrapper>
    </main>
  );
}
