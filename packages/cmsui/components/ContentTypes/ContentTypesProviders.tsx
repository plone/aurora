import { useMemo, type ReactNode } from 'react';
import {
  ContentTypesDriverProvider,
  type ContentTypesCapabilities,
} from '@plone/controlpanels';
import config from '@plone/registry';
import ControlPanelsWrapper from '../ControlPanelsWrapper/ControlPanelsWrapper';
import { createAuroraDriver } from './auroraDriver';

/**
 * Connects the content types control panel to Aurora: React Router for
 * navigation, i18next for translations, the toast queue for notifications,
 * and the Aurora driver for data, with what the backend supports.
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
    <ControlPanelsWrapper>
      <ContentTypesDriverProvider
        driver={driver}
        behaviorMetadata={config.settings.behaviorMetadata}
        stateColors={config.settings.workflowStateColors}
      >
        {children}
      </ContentTypesDriverProvider>
    </ControlPanelsWrapper>
  );
}
