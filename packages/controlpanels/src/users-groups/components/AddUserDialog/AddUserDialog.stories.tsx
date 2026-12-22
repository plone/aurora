import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { mockData } from '../../mock/fixtures';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { AddUserDialog } from './AddUserDialog';

const meta = {
  title: 'Control panels/Users and groups/Add user',
  component: AddUserDialog,
  decorators: [withUsersGroupsMockDriver],
  args: {
    isOpen: true,
    viewer: { id: 'admin', roles: ['Manager'], groups: [] },
    settings: mockData.settings,
    roles: mockData.roles,
    onClose: action('close'),
    onCreated: action('created'),
  },
} satisfies Meta<typeof AddUserDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** With the email as login, there's no username. */
export const EmailAsLogin: Story = {
  args: { settings: { ...mockData.settings, useEmailAsLogin: true } },
};

/** A Site Administrator can only give the roles they have, and `Member`. */
export const SiteAdministrator: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
};

/** Without `setPassword`, users always get a link. */
export const WithoutSetPassword: Story = {
  parameters: { driver: { mock: { capabilities: { setPassword: false } } } },
};
