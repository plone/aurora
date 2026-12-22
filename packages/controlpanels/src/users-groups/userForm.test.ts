import { buildGroupIndex } from './groupGraph';
import { splitRoles } from './roles';
import type { GroupNode, UserSchemaField, Viewer } from './types';
import {
  fieldKind,
  missingFields,
  newUserRoleOptions,
  roleOptions,
  withEdit,
} from './userForm';

const field = (extra: Partial<UserSchemaField>): UserSchemaField => ({
  name: 'field',
  title: 'Field',
  type: 'string',
  required: false,
  schema: {},
  ...extra,
});

const node = (id: string, roles: string[]): GroupNode => ({
  id,
  title: id,
  roles,
  memberGroups: [],
  memberCount: 1,
  isSpecial: false,
});

const ROLES = ['Manager', 'Site Administrator', 'Editor', 'Member'].map(
  (id) => ({ id, title: id }),
);
const manager: Viewer = { id: 'admin', roles: ['Manager'], groups: [] };
const siteAdmin: Viewer = {
  id: 'sara',
  roles: ['Site Administrator'],
  groups: [],
};

describe('fieldKind', () => {
  it.each([
    ['text', {}],
    ['text', { widget: 'url' }],
    ['textarea', { factory: 'Text', widget: 'textarea' }],
    ['choice', { choices: [{ value: 'a', title: 'A' }] }],
    ['boolean', { type: 'boolean' }],
    ['number', { type: 'integer' }],
    [undefined, { type: 'object', factory: 'Image' }],
    [undefined, { widget: 'date' }],
    [undefined, { schema: { vocabulary: { '@id': '/x' } } }],
  ])('is %s for %o', (kind, extra) => {
    expect(fieldKind(field(extra as Partial<UserSchemaField>))).toBe(kind);
  });
});

describe('withEdit', () => {
  it('keeps only what differs from what is saved', () => {
    const edits = withEdit({}, 'location', 'Bonn', null);
    expect(edits).toEqual({ location: 'Bonn' });
    expect(withEdit(edits, 'location', '', null)).toEqual({});
  });
});

describe('missingFields', () => {
  it('has the required fields the panel can edit', () => {
    const fields = [
      field({ name: 'a', required: true }),
      field({ name: 'b', required: true }),
      field({ name: 'c' }),
      field({ name: 'd', required: true, type: 'boolean' }),
      field({ name: 'e', required: true, type: 'object' }),
    ];
    expect(missingFields(fields, { a: ' ', b: 'x' })).toEqual(['a']);
  });
});

describe('roleOptions', () => {
  const index = buildGroupIndex([node('Editors', ['Editor'])]);
  const user = {
    id: 'anna',
    roles: splitRoles(
      ['Editor', 'Member', 'Retired role'],
      [{ id: 'Editors', title: 'Editors', roles: ['Editor'] }],
    ),
  };
  const options = (viewer: Viewer, edits = {}, target = user) =>
    Object.fromEntries(
      roleOptions({ roles: ROLES, user: target, edits, viewer, index }).map(
        (option) => [option.id, option],
      ),
    );

  it('locks an inherited role, with its group', () => {
    expect(options(manager).Editor).toMatchObject({
      isSelected: true,
      isDisabled: true,
      reason: 'uncertainRole',
      inheritedFrom: [{ id: 'Editors' }],
    });
  });

  it('shows the changes not saved yet', () => {
    expect(options(manager, { Member: false }).Member.isSelected).toBe(false);
  });

  it('keeps a role the site no longer offers, to take it away', () => {
    expect(options(manager)['Retired role']).toMatchObject({
      isSelected: true,
      isDisabled: false,
    });
  });

  it('gives the Manager role to Managers only', () => {
    expect(options(manager).Manager.isDisabled).toBe(false);
    expect(options(siteAdmin).Manager.reason).toBe('managerOnly');
  });

  it("locks the role that gives viewers their own access, and nobody else's", () => {
    const self = { id: 'admin', roles: splitRoles(['Manager'], []) };
    expect(options(manager, {}, self).Manager).toMatchObject({
      isSelected: true,
      isDisabled: true,
      reason: 'ownAccess',
    });
    const other = { ...self, id: 'other' };
    expect(options(manager, {}, other).Manager.isDisabled).toBe(false);
  });
});

describe('newUserRoleOptions', () => {
  it('has only the roles Plone accepts at creation', () => {
    const enabled = newUserRoleOptions(siteAdmin, ROLES, ['Member'])
      .filter((option) => !option.isDisabled)
      .map((option) => option.id);
    expect(enabled).toEqual(['Site Administrator', 'Member']);
  });
});
