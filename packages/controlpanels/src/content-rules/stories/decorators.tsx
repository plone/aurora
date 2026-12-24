import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { ControlPanelsProvider } from '../../provider/ControlPanelsProvider';
import { ContentRulesDriverProvider } from '../driver';
import type { ContentRulesDriver } from '../driver';
import { createMockContentRulesDriver } from '../mock/createMockContentRulesDriver';
import type { MockContentRulesOptions } from '../mock/createMockContentRulesDriver';

interface DriverParameters {
  /** Options for the mock driver. */
  mock?: MockContentRulesOptions;
  /** Replaces methods of the mock driver, e.g. to make one fail. */
  override?: Partial<ContentRulesDriver>;
}

function Providers({
  parameters,
  children,
}: {
  parameters: DriverParameters;
  children: ReactNode;
}) {
  const driver = useMemo(
    () => ({
      ...createMockContentRulesDriver({ latency: 200, ...parameters.mock }),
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
      <ContentRulesDriverProvider driver={driver}>
        <div className="mx-auto max-w-5xl p-6">{children}</div>
      </ContentRulesDriverProvider>
    </ControlPanelsProvider>
  );
}

/** Renders the story with the providers and a mock driver. */
export const withContentRulesDriver: Decorator = (Story, context) => (
  <Providers parameters={(context.parameters.driver ?? {}) as DriverParameters}>
    <Story />
  </Providers>
);
