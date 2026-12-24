import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { OutcomeNotice } from './OutcomeNotice';

const names = {
  anna: 'Anna Rossi',
  bob: 'Bob Bianchi',
  dora: 'Dora Esposito',
  marco: 'Marco Bianchi',
};

const meta = {
  title: 'Control panels/Users and groups/Bulk outcome',
  component: OutcomeNotice,
  decorators: [withUsersGroupsMockDriver],
  args: {
    isRetrying: false,
    onRetry: action('retry'),
    onDismiss: action('dismiss'),
    outcome: {
      action: { kind: 'addRole', role: 'Editor' },
      names,
      result: {
        succeeded: ['anna'],
        failed: [
          { id: 'bob', status: 500, details: 'Internal server error' },
          { id: 'dora', status: 500, details: 'Internal server error' },
        ],
        skipped: [{ id: 'marco', reason: 'protected' }],
      },
    },
  },
} satisfies Meta<typeof OutcomeNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PartialFailure: Story = {};

/** Nothing failed, but the panel left someone out. */
export const OnlySkipped: Story = {
  args: {
    outcome: {
      action: { kind: 'removeRole', role: 'Editor' },
      names,
      result: {
        succeeded: ['dora'],
        failed: [],
        skipped: [
          { id: 'anna', reason: 'inherited' },
          { id: 'bob', reason: 'unchanged' },
        ],
      },
    },
  },
};
