import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { mockData } from '../../mock/fixtures';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import type { UserSummary } from '../../types';
import { UsersBulkDialog } from './UsersBulkDialog';

const user = (
  id: string,
  fullname: string,
  role: string,
  email = `${id}@example.com`,
): UserSummary => ({
  id,
  username: id,
  fullname,
  email,
  roles: [
    {
      role,
      direct: true,
      inheritedFrom: [],
      uncertain: false,
      sourceNotReported: false,
    },
  ],
  rolesResolved: true,
  groups: [{ id: 'Editors', title: 'Editors' }],
});

const meta = {
  title: 'Control panels/Users and groups/Bulk change of users',
  component: UsersBulkDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    kind: 'addToGroup',
    users: [
      user('anna', 'Anna Rossi', 'Reviewer'),
      user('dora', 'Dora Esposito', 'Editor', ''),
      user('marco', 'Marco Bianchi', 'Manager'),
    ],
    viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] },
    settings: { userFolders: true, manyUsers: false },
    roles: mockData.roles,
    isRunning: false,
    onClose: action('close'),
    onRun: action('run'),
  },
} satisfies Meta<typeof UsersBulkDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AddToGroup: Story = {};
export const RemoveFromGroup: Story = { args: { kind: 'removeFromGroup' } };
export const AssignRole: Story = { args: { kind: 'addRole' } };
export const RemoveRole: Story = { args: { kind: 'removeRole' } };
/** Someone without an email address is left out. */
export const SendPasswordReset: Story = { args: { kind: 'resetPassword' } };
/** A Manager is left out for a Site Administrator. */
export const DeleteUsers: Story = { args: { kind: 'deleteUsers' } };
