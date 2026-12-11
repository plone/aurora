import type { Meta, StoryObj } from '@storybook/react-vite';
import { withMockUndoDriver } from '../../stories/decorators';
import type { UndoDriverParameters } from '../../stories/decorators';
import { UndoControlPanel } from './UndoControlPanel';

const meta = {
  title: 'Control panels/Undo',
  component: UndoControlPanel,
  decorators: [withMockUndoDriver],
} satisfies Meta<typeof UndoControlPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Select some transactions and undo them: the undo shows up as the newest
 * transaction, and undoing the same one again fails, as in the ZODB. The last
 * page has Zope's own transactions, which the confirmation warns about.
 */
export const Transactions: Story = {};

export const Empty: Story = {
  parameters: {
    driver: { mock: { transactions: [] } } satisfies UndoDriverParameters,
  },
};

/** Every undo fails, as when a later transaction changed the same content. */
export const UndoFails: Story = {
  parameters: {
    driver: {
      override: {
        undoTransactions: () =>
          new Promise((_, reject) =>
            setTimeout(
              () => reject(new Error('Failed in undoing transactions')),
              300,
            ),
          ),
      },
    } satisfies UndoDriverParameters,
  },
};

export const LoadingFails: Story = {
  parameters: {
    driver: {
      override: {
        listTransactions: () => Promise.reject(new Error('Unauthorized')),
      },
    } satisfies UndoDriverParameters,
  },
};
