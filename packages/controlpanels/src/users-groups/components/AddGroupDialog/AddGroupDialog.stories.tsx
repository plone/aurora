import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { AddGroupDialog } from './AddGroupDialog';

const roles = ['Contributor', 'Editor', 'Manager', 'Member', 'Reviewer'].map(
  (id) => ({ id, title: id }),
);

const meta = {
  title: 'Control panels/Users and groups/Add group',
  component: AddGroupDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    isOpen: true,
    viewer: { id: 'admin', roles: ['Manager'], groups: [] },
    roles,
    onClose: action('close'),
    onCreated: action('created'),
  },
} satisfies Meta<typeof AddGroupDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A Site Administrator can't make a group of Managers. */
export const SiteAdministrator: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  parameters: { driver: { mock: { actingAs: 'siteAdministrator' } } },
};
