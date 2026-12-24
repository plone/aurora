import { useMemo, type ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { UndoDriverProvider } from '@plone/controlpanels';
import ControlPanelScreens from '../ControlPanel/ControlPanelScreens';
import { createAuroraUndoDriver } from './auroraUndoDriver';

/**
 * Connects the Undo control panel to Aurora (see `ControlPanelScreens`), with
 * the Aurora driver for data. Dates follow the language of the page, not the
 * browser's.
 */
export default function UndoProviders({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const driver = useMemo(() => createAuroraUndoDriver(), []);

  return (
    <I18nProvider locale={i18n.language}>
      <ControlPanelScreens>
        <UndoDriverProvider driver={driver}>{children}</UndoDriverProvider>
      </ControlPanelScreens>
    </I18nProvider>
  );
}
