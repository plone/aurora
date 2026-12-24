import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { DeleteUserDialog } from './DeleteUserDialog';

const meta = {
  title: 'Control panels/Users and groups/Delete user',
  component: DeleteUserDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    user: { id: 'anna', name: 'Anna Rossi' },
    viewer: { id: 'admin', roles: ['Manager'], groups: [] },
    settings: { userFolders: false, manyUsers: false },
    onClose: action('close'),
    onDeleted: action('deleted'),
  },
} satisfies Meta<typeof DeleteUserDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** On a site with personal folders. */
export const WithPersonalFolder: Story = {
  args: { settings: { userFolders: true, manyUsers: false } },
};

/** Plone refuses it halfway. */
export const PartiallyCleared: Story = {
  parameters: {
    driver: {
      override: {
        deleteUsers: () =>
          Promise.resolve({
            succeeded: [],
            skipped: [],
            failed: [
              {
                id: 'anna',
                status: 500,
                details: 'Internal server error',
                kind: 'partiallyCleared',
                cleared: { roles: true, groups: [] },
              },
            ],
          }),
      },
    },
  },
};
