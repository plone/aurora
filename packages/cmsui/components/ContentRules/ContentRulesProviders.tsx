import { useMemo, type ReactNode } from 'react';
import { ContentRulesDriverProvider } from '@plone/controlpanels';
import ControlPanelScreens from '../ControlPanel/ControlPanelScreens';
import { createAuroraContentRulesDriver } from './auroraContentRulesDriver';

/**
 * Connects the content rules screens to Aurora (see `ControlPanelScreens`),
 * with the Aurora driver for data.
 */
export default function ContentRulesProviders({
  children,
}: {
  children: ReactNode;
}) {
  const driver = useMemo(() => createAuroraContentRulesDriver(), []);

  return (
    <ControlPanelScreens>
      <ContentRulesDriverProvider driver={driver}>
        {children}
      </ContentRulesDriverProvider>
    </ControlPanelScreens>
  );
}
