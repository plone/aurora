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

/** Some users can't be changed: "Retry failed" tries only those again. Select a few and assign them a role. */
export const BulkPartialFailure: Story = {
  parameters: {
    driver: {
      override: {
        setUsersRoles: (ids: string[]) =>
          Promise.resolve({
            succeeded: ids.slice(1),
            failed: [
              { id: ids[0], status: 500, details: 'Internal server error' },
            ],
            skipped: [],
          }),
      },
    },
  },
};

/** The Groups tab. "Logged-in users", which Plone manages, stays at the top. */
export const Groups: Story = { parameters: { path: 'groups' } };

/** "Many groups": nothing is listed before a search. */
export const GroupsManyGroups: Story = {
  parameters: {
    path: 'groups',
    driver: { mock: { data: { settings: { ...settings, manyGroups: true } } } },
  },
};

/** The groups on a small screen. */
export const GroupsMobile: Story = {
  parameters: { path: 'groups' },
  globals: { viewport: { value: 'mobile1' } },
};

/** The groups can't be loaded. */
export const GroupsLoadError: Story = {
  parameters: {
    path: 'groups',
    driver: {
      override: {
        searchGroups: () => Promise.reject(new Error('Service unavailable')),
      },
    },
  },
};

/** A group with users and a group in it. Members are added and removed at once. */
export const GroupSheet: Story = { parameters: { path: 'groups/Editors' } };

/** Roles that come from a parent group can't be changed here. */
export const GroupSheetInheritedRoles: Story = {
  parameters: { path: 'groups/Press%20office' },
};

/** Plone manages this group's members, and doesn't report its roles. */
export const GroupSheetLoggedInUsers: Story = {
  parameters: { path: 'groups/AuthenticatedUsers' },
};

/** A Site Administrator can't change who is in a group that gives the Manager role. */
export const GroupSheetProtected: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  parameters: {
    path: 'groups/Administrators',
    driver: { mock: { actingAs: 'siteAdministrator' } },
  },
};

/** A backend where groups can't be put in groups: they are shown, not changed. */
export const GroupSheetWithoutNestedGroups: Story = {
  parameters: {
    path: 'groups/Editors',
    driver: { mock: { capabilities: { nestedGroups: false } } },
  },
};

/** Adding or removing a member fails: the list stays as Plone has it. */
export const GroupSheetMemberError: Story = {
  parameters: {
    path: 'groups/Editors',
    driver: {
      override: {
        changeMembers: () =>
          Promise.reject(
            Object.assign(new Error('Not allowed'), { status: 403 }),
          ),
      },
    },
  },
};

/** The group sheet on a small screen. */
export const GroupSheetMobile: Story = {
  parameters: { path: 'groups/Editors' },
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

/** Who is in which group. Each cell is saved at once; the arrows move between them, and Space changes one. */
export const Memberships: Story = { parameters: { path: 'memberships' } };

/** A Site Administrator can't change Managers, or groups that give that role. */
export const MembershipsAsSiteAdministrator: Story = {
  args: { viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] } },
  parameters: {
    path: 'memberships',
    driver: { mock: { actingAs: 'siteAdministrator' } },
  },
};

/** "Many groups": nothing before a search, then only the groups of who is listed. */
export const MembershipsManyGroups: Story = {
  parameters: {
    path: 'memberships',
    driver: { mock: { data: { settings: { ...settings, manyGroups: true } } } },
  },
};

/** Changes fail: the cell goes back, with the reason. */
export const MembershipsSaveError: Story = {
  parameters: {
    path: 'memberships',
    driver: {
      override: {
        changeMembers: () =>
          Promise.reject(
            Object.assign(new Error('Internal server error'), { status: 500 }),
          ),
      },
    },
  },
};

/** The memberships on a small screen. */
export const MembershipsMobile: Story = {
  parameters: { path: 'memberships' },
  globals: { viewport: { value: 'mobile1' } },
};
