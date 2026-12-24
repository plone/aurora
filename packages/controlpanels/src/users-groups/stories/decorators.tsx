import { useMemo } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { ControlPanelsProvider } from '../../provider/ControlPanelsProvider';
import { useMemoryNavigation } from './memoryNavigation';
import { UsersGroupsDriverProvider, type UsersGroupsDriver } from '../driver';
import {
  createUsersGroupsMockDriver,
  type UsersGroupsMockOptions,
} from '../mock/createMockDriver';

import { USERS_GROUPS_BASE_PATH } from '../paths';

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

function StoryApp({
  parameters,
  initialPath,
  children,
}: {
  parameters: UsersGroupsDriverParameters;
  initialPath: string;
  children: (path: string) => React.ReactNode;
}) {
  const { path, navigate, useBlocker } = useMemoryNavigation(initialPath);
  const driver = useMemo(
    () => ({
      ...createUsersGroupsMockDriver({ latency: 300, ...parameters.mock }),
      ...parameters.override,
    }),
    [parameters],
  );
  return (
    <ControlPanelsProvider
      navigate={navigate}
      useBlocker={useBlocker}
      notify={action('notify')}
    >
      <UsersGroupsDriverProvider driver={driver}>
        {children(path)}
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>
  );
}

/**
 * Like `withUsersGroupsMockDriver`, for the whole panel: links and sheets
 * work, and the story gets the `section` and `id` of the current path. The
 * `path` parameter says where it starts.
 */
export const withUsersGroupsApp: Decorator = (Story, context) => (
  <StoryApp
    parameters={
      (context.parameters.driver ?? {}) as UsersGroupsDriverParameters
    }
    initialPath={`${USERS_GROUPS_BASE_PATH}/${context.parameters.path ?? 'users'}`}
  >
    {(path) => {
      const [section, id] = path
        .slice(USERS_GROUPS_BASE_PATH.length + 1)
        .split('/');
      return (
        <Story
          args={{
            ...context.args,
            section,
            id: id && decodeURIComponent(id),
          }}
        />
      );
    }}
  </StoryApp>
);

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
