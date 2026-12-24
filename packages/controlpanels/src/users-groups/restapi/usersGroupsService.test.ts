import { describe, expect, it } from 'vitest';
import groupEditors from '../mock/fixtures/restapi/group-editors.json';
import groupsListing from '../mock/fixtures/restapi/groups-listing.json';
import security from '../mock/fixtures/restapi/controlpanels-security.json';
import usergroup from '../mock/fixtures/restapi/controlpanels-usergroup.json';
import userAnna from '../mock/fixtures/restapi/user-anna.json';
import userBob from '../mock/fixtures/restapi/user-bob.json';
import userRoot from '../mock/fixtures/restapi/user-root-admin.json';
import roles from '../mock/fixtures/roles.json';
import userschema from '../mock/fixtures/userschema.json';
import {
  toBulkFailure,
  toBulkResult,
  toGroupNode,
  toGroupSummary,
  toRoleInfos,
  toSettings,
  toUserDetails,
  toUserSchema,
  toUserSummary,
  toUsersGroupsCapabilities,
  type GroupResponse,
  type UserResponse,
  type UserSchemaResponse,
} from './usersGroupsService';

const groups = groupsListing as unknown as GroupResponse[];
const info = new Map(
  groups.map((g) => [
    g.id,
    {
      title: g.title ?? g.id,
      roles: g.roles.filter((r) => r !== 'Authenticated'),
    },
  ]),
);

describe('toUsersGroupsCapabilities', () => {
  it('turns everything Plone offers on', () => {
    expect(toUsersGroupsCapabilities({ directRoles: false })).toEqual({
      passwordReset: true,
      setPassword: true,
      localRolesCleanup: true,
      exactRoles: false,
      csvExport: true,
      csvImport: true,
      nestedGroups: true,
    });
  });

  it('follows directRoles for exactRoles', () => {
    expect(toUsersGroupsCapabilities({ directRoles: true }).exactRoles).toBe(
      true,
    );
  });

  it("turns everything off for another site type, such as Nick's", () => {
    expect(
      toUsersGroupsCapabilities({ siteType: 'Site', directRoles: false }),
    ).toMatchObject({
      passwordReset: false,
      nestedGroups: false,
      exactRoles: false,
    });
  });
});

describe('the captured answers', () => {
  it('maps the settings, with the user folders', () => {
    expect(toSettings(usergroup, security)).toEqual({
      manyUsers: false,
      manyGroups: false,
      useEmailAsLogin: false,
      enableUserPwdChoice: false,
      userFolders: false,
    });
    expect(
      toSettings(
        { data: { many_groups: true } },
        { data: { enable_user_folders: true, use_email_as_login: true } },
      ),
    ).toMatchObject({
      manyGroups: true,
      userFolders: true,
      useEmailAsLogin: true,
    });
  });

  it('maps the roles, without pseudo-roles', () => {
    expect(toRoleInfos(roles).map((role) => role.id)).toContain('Editor');
    expect(
      toRoleInfos([{ id: 'Authenticated' }, { id: 'Owner' }, { id: 'Reader' }]),
    ).toEqual([{ id: 'Reader', title: 'Reader' }]);
  });

  it('maps the user schema', () => {
    const schema = toUserSchema(userschema as unknown as UserSchemaResponse);
    expect(schema.fieldsets[0].fields).toContain('portrait');
    expect(schema.fields.email.required).toBe(true);
    expect(schema.fields.fullname.required).toBe(false);
    expect(schema.fields.portrait.factory).toBe('Image');
  });

  it("maps Anna with the groups' titles, not the ids Plone puts in", () => {
    const anna = toUserSummary(userAnna as unknown as UserResponse, info);
    expect(anna.groups).toEqual([
      { id: 'plip479-editors', title: 'PLIP Editors' },
    ]);
    expect(anna.rolesResolved).toBe(true);
    const roles = Object.fromEntries(anna.roles.map((r) => [r.role, r]));
    expect(roles.Editor).toMatchObject({ direct: false, uncertain: true });
    expect(roles.Editor.inheritedFrom).toEqual([
      { id: 'plip479-editors', title: 'PLIP Editors' },
    ]);
    expect(roles.Contributor.direct).toBe(true);
  });

  it('maps Bob through a nested group', () => {
    const bob = toUserSummary(userBob as unknown as UserResponse, info);
    expect(bob.groups.map((g) => g.id)).toEqual([
      'plip479-editors',
      'plip479-press',
    ]);
    expect(bob.fullname).toBe('Bob Bianchi');
  });

  it('maps the root admin, without groups, and null as empty', () => {
    const admin = toUserSummary(userRoot as unknown as UserResponse, info);
    expect(admin).toMatchObject({ groups: [], fullname: '', email: '' });
    expect(admin.roles).toEqual([
      expect.objectContaining({ role: 'Manager', direct: true }),
    ]);
  });

  it("tells Plone's own admin from the users of the site", () => {
    const details = (user: unknown) =>
      toUserDetails(user as UserResponse, info).isOutsideSite;
    expect(details(userRoot)).toBe(true);
    expect(details(userAnna)).toBeUndefined();
    // A Manager of the site in no group: Plone still reports this one.
    expect(
      details({
        ...userRoot,
        groups: {
          items_total: 1,
          items: [{ id: 'AuthenticatedUsers', title: 'AuthenticatedUsers' }],
        },
      }),
    ).toBeUndefined();
  });

  it('keeps the other schema values as properties', () => {
    const details = toUserDetails(userAnna as unknown as UserResponse, info);
    expect(Object.keys(details.properties).sort()).toEqual([
      'description',
      'home_page',
      'location',
      'portrait',
    ]);
  });

  it("doesn't split roles without the groups' roles (many groups)", () => {
    const anna = toUserSummary(userAnna as unknown as UserResponse, undefined);
    expect(anna.rolesResolved).toBe(false);
    expect(anna.groups).toEqual([
      { id: 'plip479-editors', title: 'plip479-editors' },
    ]);
    expect(
      anna.roles.every(
        (r) => !r.direct && r.uncertain && r.inheritedFrom.length === 0,
      ),
    ).toBe(true);
  });

  it('maps a group, with null as empty and no Authenticated', () => {
    const editors = toGroupSummary(groupEditors as unknown as GroupResponse);
    expect(editors).toEqual({
      id: 'plip479-editors',
      title: 'PLIP Editors',
      description: 'Edit content',
      email: 'editors@example.com',
      roles: ['Editor'],
      memberCount: 3,
      isSpecial: false,
    });
    const special = groups.find(
      (g) => g.id === 'AuthenticatedUsers',
    ) as GroupResponse;
    expect(toGroupSummary(special)).toMatchObject({
      isSpecial: true,
      roles: [],
    });
    expect(
      toGroupSummary({
        ...special,
        id: 'x',
        title: null,
        email: null,
        description: null,
        members: undefined,
      }),
    ).toMatchObject({
      title: 'x',
      email: '',
      description: '',
    });
  });

  it('maps a group node with the member groups only', () => {
    const node = toGroupNode(
      { ...(groupEditors as unknown as GroupResponse) },
      new Set(['plip479-editors', 'plip479-anna']),
    );
    expect(node.memberGroups).toEqual(['plip479-anna']);
    expect(node.memberCount).toBe(3);
  });
});

describe('bulk results', () => {
  it('reports every failure as failed, with its status and Plone text, never skipped', () => {
    const refusal = Object.assign(
      new Error("You don't have permission to delete this user."),
      { status: 400 },
    );
    const result = toBulkResult(
      {
        succeeded: [{ item: 'a', value: 1 }],
        failed: [
          { item: 'b', error: refusal },
          {
            item: 'c',
            error: Object.assign(new Error('boom'), { status: 500 }),
          },
        ],
      },
      (id) => id,
    );
    expect(result).toEqual({
      succeeded: ['a'],
      failed: [
        {
          id: 'b',
          status: 400,
          details: "You don't have permission to delete this user.",
        },
        { id: 'c', status: 500, details: 'boom' },
      ],
      skipped: [],
    });
  });

  it('removes query strings from the details', () => {
    expect(
      toBulkFailure('x', new Error('cannot GET /@users?search=a%40b.it (404)')),
    ).toEqual({
      id: 'x',
      status: undefined,
      details: 'cannot GET /@users (404)',
    });
  });
});
