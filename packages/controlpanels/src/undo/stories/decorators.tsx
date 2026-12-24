import { useMemo } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { ControlPanelsProvider } from '../../provider/ControlPanelsProvider';
import { UndoDriverProvider } from '../driver';
import type { UndoDriver } from '../driver';
import { createMockUndoDriver } from '../mock/createMockUndoDriver';
import type { MockUndoDriverOptions } from '../mock/createMockUndoDriver';

export interface UndoDriverParameters {
  /** Options for the mock driver. */
  mock?: MockUndoDriverOptions;
  /** Replaces methods of the mock driver, e.g. to make one fail. */
  override?: Partial<UndoDriver>;
}

function Providers({
  parameters,
  children,
}: {
  parameters: UndoDriverParameters;
  children: React.ReactNode;
}) {
  const driver = useMemo(
    () => ({
      ...createMockUndoDriver({ latency: 300, ...parameters.mock }),
      ...parameters.override,
    }),
    [parameters],
  );
  return (
    <ControlPanelsProvider
      navigate={action('navigate')}
      notify={action('notify')}
    >
      <UndoDriverProvider driver={driver}>{children}</UndoDriverProvider>
    </ControlPanelsProvider>
  );
}

/** Renders the story with the providers and a mock Undo driver. */
export const withMockUndoDriver: Decorator = (Story, context) => (
  <Providers
    parameters={(context.parameters.driver ?? {}) as UndoDriverParameters}
  >
    <Story />
  </Providers>
);
