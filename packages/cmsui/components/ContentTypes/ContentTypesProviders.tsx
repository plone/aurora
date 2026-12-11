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
  title,
  description,
  tTitle,
  tDescription,
}: {
  /** From `contentTypesBackend`, in the route's loader. */
  capabilities?: ContentTypesCapabilities;
  children: ReactNode;
  title?: string | ReactNode;
  description?: string | ReactNode;
  tTitle?: string;
  tDescription?: string;
}) {
  // Loaders return new objects, so compare what they say.
  const key = JSON.stringify(capabilities ?? null);
  const driver = useMemo(
    () => createAuroraDriver(capabilities),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return (
    <ControlPanelsWrapper
      title={title}
      description={description}
      tTitle={tTitle}
      tDescription={tDescription}
    >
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
