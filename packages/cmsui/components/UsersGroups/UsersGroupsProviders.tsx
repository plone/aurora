import { useMemo, type ReactNode } from 'react';
import {
  UsersGroupsDriverProvider,
  type UsersGroupsCapabilities,
} from '@plone/controlpanels';
import ControlPanelScreens from '../ControlPanel/ControlPanelScreens';
import { createUsersGroupsAuroraDriver } from './auroraDriver';

/**
 * Connects the users and groups control panel to Aurora (see
 * `ControlPanelScreens`), with the Aurora driver for data and what the
 * backend supports.
 */
export default function UsersGroupsProviders({
  capabilities,
  children,
}: {
  /** From `restApiBackend`, in the route's loader. */
  capabilities: UsersGroupsCapabilities;
  children: ReactNode;
}) {
  // Loaders return new objects, so compare what they say.
  const key = JSON.stringify(capabilities);
  const driver = useMemo(
    () => createUsersGroupsAuroraDriver(capabilities),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return (
    <ControlPanelScreens>
      <UsersGroupsDriverProvider driver={driver}>
        {children}
      </UsersGroupsDriverProvider>
    </ControlPanelScreens>
  );
}
