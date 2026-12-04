import { useMemo, type ReactNode } from 'react';
import { UndoDriverProvider } from '@plone/controlpanels';
import { createAuroraUndoDriver } from './auroraUndoDriver';

/**
 * Connects the Undo control panel to Aurora: React Router for navigation,
 * i18next for translations, the toast queue for notifications, and the
 * Aurora driver for data.
 */
export default function UndoProviders({ children }: { children: ReactNode }) {
  const driver = useMemo(() => createAuroraUndoDriver(), []);

  return <UndoDriverProvider driver={driver}>{children}</UndoDriverProvider>;
}
