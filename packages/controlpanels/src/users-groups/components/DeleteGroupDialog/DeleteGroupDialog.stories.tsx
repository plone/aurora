import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { DeleteGroupDialog } from './DeleteGroupDialog';

const meta = {
  title: 'Control panels/Users and groups/Delete group',
  component: DeleteGroupDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    group: { id: 'Editors', name: 'Editors' },
    onClose: action('close'),
    onDeleted: action('deleted'),
  },
} satisfies Meta<typeof DeleteGroupDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Plone refuses it. */
export const Failed: Story = {
  parameters: {
    driver: {
      override: {
        deleteGroups: () =>
          Promise.resolve({
            succeeded: [],
            skipped: [],
            failed: [{ id: 'Editors', status: 403, details: 'Not allowed' }],
          }),
      },
    },
  },
};
