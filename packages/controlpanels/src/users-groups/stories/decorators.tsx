import { useMemo } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { ControlPanelsProvider } from '../../provider/ControlPanelsProvider';
import { UsersGroupsDriverProvider, type UsersGroupsDriver } from '../driver';
import {
  createUsersGroupsMockDriver,
  type UsersGroupsMockOptions,
} from '../mock/createMockDriver';

export interface UsersGroupsDriverParameters {
  /** Options for the mock driver. */
  mock?: UsersGroupsMockOptions;
  /** Replaces methods of the mock driver, e.g. to make one fail. */
  override?: Partial<UsersGroupsDriver>;
}

function Providers({
  parameters,
  children,
}: {
  parameters: UsersGroupsDriverParameters;
  children: React.ReactNode;
}) {
  const driver = useMemo(
    () => ({
      ...createUsersGroupsMockDriver({ latency: 300, ...parameters.mock }),
      ...parameters.override,
    }),
    [parameters],
  );
  return (
    <ControlPanelsProvider
      // Stories don't leave the page: show where a link would go instead.
      navigate={action('navigate')}
      notify={action('notify')}
    >
      <UsersGroupsDriverProvider driver={driver}>
        {children}
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>
  );
}

/** Renders the story with the providers and a mock driver. */
export const withUsersGroupsMockDriver: Decorator = (Story, context) => (
  <Providers
    parameters={
      (context.parameters.driver ?? {}) as UsersGroupsDriverParameters
    }
  >
    <Story />
  </Providers>
);
