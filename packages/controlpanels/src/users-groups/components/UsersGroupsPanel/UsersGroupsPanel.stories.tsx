import type { Meta, StoryObj } from '@storybook/react-vite';
import { settings } from '../../mock/fixtures/settings';
import { withUsersGroupsApp } from '../../stories/decorators';
import { UsersGroupsPanel } from './UsersGroupsPanel';

const meta = {
  title: 'Control panels/Users and groups/Panel',
  component: UsersGroupsPanel,
  decorators: [
    withUsersGroupsApp,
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

/** A user's sheet, over the list. Escape or a click outside goes back, and asks first with unsaved changes. */
export const UserSheet: Story = { parameters: { path: 'users/anna' } };

/** Groups reached through other groups say which. */
export const UserSheetNestedGroups: Story = {
  parameters: { path: 'users/bob' },
};

/** Your own user: what would lock you out can't be changed. */
export const UserSheetOwnUser: Story = { parameters: { path: 'users/admin' } };

/** A Site Administrator can look at a Manager, but not change them. */
export const UserSheetProtected: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  parameters: {
    path: 'users/marco',
    driver: { mock: { actingAs: 'siteAdministrator' } },
  },
};

/** A backend that can't reset passwords or clean up after deleted users. */
export const UserSheetWithoutCapabilities: Story = {
  parameters: {
    path: 'users/anna',
    driver: {
      mock: {
        capabilities: { passwordReset: false, localRolesCleanup: false },
      },
    },
  },
};

/** The user was deleted meanwhile. */
export const UserSheetNotFound: Story = {
  parameters: { path: 'users/nobody' },
};

/** Saving fails: the changes stay, with the reason. */
export const UserSheetSaveError: Story = {
  parameters: {
    path: 'users/anna',
    driver: {
      override: {
        updateUser: () =>
          Promise.reject(
            Object.assign(new Error("You can't update this user"), {
              status: 403,
            }),
          ),
      },
    },
  },
};

/** The sheet on a small screen. */
export const UserSheetMobile: Story = {
  parameters: { path: 'users/anna' },
  globals: { viewport: { value: 'mobile1' } },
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
