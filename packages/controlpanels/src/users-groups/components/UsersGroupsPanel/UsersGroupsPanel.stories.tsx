import type { Meta, StoryObj } from '@storybook/react-vite';
import { settings } from '../../mock/fixtures/settings';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { UsersGroupsPanel } from './UsersGroupsPanel';

const meta = {
  title: 'Control panels/Users and groups/Panel',
  component: UsersGroupsPanel,
  decorators: [
    withUsersGroupsMockDriver,
    (Story) => (
      <div className="mx-auto max-w-5xl p-6">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { viewer: { id: 'admin', roles: ['Manager'], groups: [] } },
} satisfies Meta<typeof UsersGroupsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Search, filter and sort the users. Dashed roles come from a group. */
export const Users: Story = {};

/** A Site Administrator sees the same list. */
export const SiteAdministrator: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  parameters: { driver: { mock: { actingAs: 'siteAdministrator' } } },
};

/** "Many users": nothing is listed before a search. */
export const ManyUsers: Story = {
  parameters: {
    driver: { mock: { data: { settings: { ...settings, manyUsers: true } } } },
  },
};

/** "Many groups": no group filter, and roles without their source. */
export const ManyGroups: Story = {
  parameters: {
    driver: { mock: { data: { settings: { ...settings, manyGroups: true } } } },
  },
};

/** A slow backend. */
export const Loading: Story = {
  parameters: { driver: { mock: { latency: 60_000 } } },
};

/** The users can't be loaded. */
export const LoadError: Story = {
  parameters: {
    driver: {
      override: {
        searchUsers: () => Promise.reject(new Error('Service unavailable')),
      },
    },
  },
};

/** Without the Manager or Site Administrator role, nothing is loaded. */
export const NoAccess: Story = {
  args: { viewer: { id: 'alice', roles: ['Member'], groups: [] } },
};

/** On a small screen, a list of cards. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
