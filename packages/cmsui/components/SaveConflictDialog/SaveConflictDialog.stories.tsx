import type { Meta, StoryObj } from '@storybook/react-vite';
import SaveConflictDialog from './SaveConflictDialog';

const meta = {
  title: 'CMSUI/SaveConflictDialog',
  component: SaveConflictDialog,
  args: {
    conflict: {
      name: 'Jane Doe',
      date: '2027-01-01T10:00:00+00:00',
      changesPath: '/@@diff/my-page?base=1&compare=2',
    },
    onSaveAnyway: () => {},
    onCancel: () => {},
  },
} satisfies Meta<typeof SaveConflictDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The item has no versions. */
export const WithoutHistory: Story = { args: { conflict: {} } };
