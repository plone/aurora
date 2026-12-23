import { useMemo, type ReactNode } from 'react';
import {
  ContentTypesDriverProvider,
  type ContentTypesCapabilities,
} from '@plone/controlpanels';
import config from '@plone/registry';
import ControlPanelScreens from '../ControlPanel/ControlPanelScreens';
import { createAuroraDriver } from './auroraDriver';

/**
 * Connects the content types control panel to Aurora (see
 * `ControlPanelScreens`), with the Aurora driver for data and what the
 * backend supports.
 */
export default function ContentTypesProviders({
  capabilities,
  children,
}: {
  /** From `contentTypesBackend`, in the route's loader. */
  capabilities?: ContentTypesCapabilities;
  children: ReactNode;
}) {
  // Loaders return new objects, so compare what they say.
  const key = JSON.stringify(capabilities ?? null);
  const driver = useMemo(
    () => createAuroraDriver(capabilities),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return (
    <ControlPanelScreens>
      <ContentTypesDriverProvider
        driver={driver}
        behaviorMetadata={config.settings.behaviorMetadata}
        stateColors={config.settings.workflowStateColors}
      >
        {children}
      </ContentTypesDriverProvider>
    </ControlPanelScreens>
  );
}
