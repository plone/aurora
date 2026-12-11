import { describe, expect, it } from 'vitest';
import { buildGroupIndex } from './groupGraph';
import { groupRolesToSave, rolePatch, splitRoles } from './roles';
import type { GroupNode } from './types';

const node = (
  id: string,
  roles: string[],
  memberGroups: string[] = [],
): GroupNode => ({
  id,
  title: id,
  roles,
  memberGroups,
  memberCount: 0,
  isSpecial: false,
});

const editors = { id: 'Editors', title: 'Editors', roles: ['Editor'] };

/** What plone.restapi 10.3.0 stores for a role patch: `effective - false + true`. */
const stored = (effective: string[], patch: Record<string, boolean>) =>
  [
    ...effective.filter((role) => patch[role] !== false),
    ...Object.keys(patch).filter((role) => patch[role]),
  ].filter((role, i, all) => all.indexOf(role) === i);

describe('splitRoles', () => {
  it('shows roles without a group as direct', () => {
    expect(splitRoles(['Reviewer'], [])).toEqual([
      {
        role: 'Reviewer',
        direct: true,
        inheritedFrom: [],
        uncertain: false,
        sourceNotReported: false,
      },
    ]);
  });

  it('shows a role from a group as inherited, and uncertain', () => {
    const [editor] = splitRoles(['Editor'], [editors]);
    expect(editor).toMatchObject({
      role: 'Editor',
      direct: false,
      uncertain: true,
      inheritedFrom: [{ id: 'Editors', title: 'Editors' }],
    });
  });

  it('narrows a nested inheritance to the group that holds the role itself', () => {
    const index = buildGroupIndex([
      node('Editors', ['Editor'], ['Press']),
      node('Press', ['Editor']),
    ]);
    const groups = [
      { id: 'Editors', title: 'Editors', roles: ['Editor'] },
      { id: 'Press', title: 'Press', roles: ['Editor'] },
    ];
    expect(splitRoles(['Editor'], groups)[0].inheritedFrom).toHaveLength(2);
    expect(splitRoles(['Editor'], groups, { index })[0].inheritedFrom).toEqual([
      { id: 'Editors', title: 'Editors' },
    ]);
  });

  it('drops pseudo-roles, sorts, and never blames AuthenticatedUsers', () => {
    const split = splitRoles(
      ['Reviewer', 'Authenticated', 'Owner', 'Anonymous', 'Contributor'],
      [
        {
          id: 'AuthenticatedUsers',
          title: 'AuthenticatedUsers',
          roles: ['Reviewer'],
        },
      ],
    );
    expect(split.map((item) => item.role)).toEqual(['Contributor', 'Reviewer']);
    expect(split.every((item) => item.inheritedFrom.length === 0)).toBe(true);
  });

  it('shows every role of a root admin without groups as direct', () => {
    expect(splitRoles(['Manager'], []).every((item) => item.direct)).toBe(true);
  });

  it('with the direct roles (exact mode), nothing is uncertain', () => {
    const [editor] = splitRoles(['Editor'], [editors], { direct: ['Editor'] });
    expect(editor).toMatchObject({ direct: true, uncertain: false });
    expect(editor.inheritedFrom).toHaveLength(1);
    const [other] = splitRoles(['Editor'], [editors], { direct: [] });
    expect(other).toMatchObject({ direct: false, uncertain: false });
  });

  it('marks a role from an unreported source, read-only', () => {
    const [reader] = splitRoles(['Reader'], [], { unreported: ['Reader'] });
    expect(reader).toMatchObject({
      direct: false,
      uncertain: true,
      sourceNotReported: true,
    });
  });

  it("doesn't split when the groups' roles weren't loaded", () => {
    const split = splitRoles(['Editor', 'Reviewer'], [], { unresolved: true });
    expect(split).toEqual([
      expect.objectContaining({
        role: 'Editor',
        direct: false,
        inheritedFrom: [],
        uncertain: true,
      }),
      expect.objectContaining({
        role: 'Reviewer',
        direct: false,
        inheritedFrom: [],
        uncertain: true,
      }),
    ]);
  });
});

describe('rolePatch', () => {
  const anna = () =>
    splitRoles(['Contributor', 'Editor', 'Reviewer'], [editors]);

  it('Given Anna has Editor inherited from Editors, when Reviewer is added and saved, then the patch is {Reviewer: true, Editor: false}', () => {
    const current = splitRoles(['Contributor', 'Editor'], [editors]);
    expect(rolePatch(current, { Reviewer: true }, false)).toEqual({
      Reviewer: true,
      Editor: false,
    });
  });

  it('then leaves Editors: the direct roles are only Reviewer, and Editor is gone', () => {
    const current = splitRoles(['Contributor', 'Editor'], [editors]);
    const patch = rolePatch(
      current,
      { Reviewer: true, Contributor: false },
      false,
    );
    // Anna is stored with Reviewer only, and Editor only comes from the group.
    expect(stored(['Contributor', 'Editor'], patch)).toEqual(['Reviewer']);
  });

  it('removes a direct role', () => {
    expect(rolePatch(anna(), { Contributor: false }, false)).toEqual({
      Contributor: false,
      Editor: false,
    });
  });

  it('ignores a change to an uncertain role', () => {
    expect(rolePatch(anna(), { Editor: false }, false)).toEqual({});
    expect(rolePatch(anna(), { Editor: true }, false)).toEqual({});
  });

  it('sends false for roles inherited through a nested group too', () => {
    const current = splitRoles(
      ['Contributor', 'Editor'],
      [
        { id: 'Newsroom', title: 'Newsroom', roles: ['Contributor', 'Editor'] },
        { id: 'Editors', title: 'Editors', roles: ['Editor'] },
      ],
    );
    expect(rolePatch(current, { Reader: true }, false)).toEqual({
      Reader: true,
      Contributor: false,
      Editor: false,
    });
  });

  it('never patches pseudo-roles', () => {
    expect(
      rolePatch(
        [],
        { Owner: true, Authenticated: true, Anonymous: false },
        false,
      ),
    ).toEqual({});
  });

  it('sends nothing when nothing really changes', () => {
    expect(
      rolePatch(anna(), { Contributor: true, Reader: false }, false),
    ).toEqual({});
  });

  it('with exact roles, sends no false for inherited roles and can make one direct', () => {
    const current = splitRoles(['Contributor', 'Editor'], [editors], {
      direct: ['Contributor'],
    });
    expect(rolePatch(current, { Reviewer: true }, true)).toEqual({
      Reviewer: true,
    });
    expect(rolePatch(current, { Editor: true }, true)).toEqual({
      Editor: true,
    });
  });

  it('keeps a role that is direct and also inherited, when another role changes', () => {
    // Exact mode: Plone says Editor is direct, and Editors gives it too.
    const current = splitRoles(['Contributor', 'Editor'], [editors], {
      direct: ['Editor'],
    });
    expect(current[1]).toMatchObject({ role: 'Editor', direct: true });
    expect(current[1].inheritedFrom).toHaveLength(1);
    expect(rolePatch(current, { Reviewer: true }, false)).toEqual({
      Reviewer: true,
      Editor: true,
    });
    expect(
      stored(
        ['Contributor', 'Editor'],
        rolePatch(current, { Reviewer: true }, false),
      ),
    ).toEqual(['Contributor', 'Editor', 'Reviewer']);
  });

  it('removes a role that is direct and also inherited when the user removes it', () => {
    const current = splitRoles(['Editor'], [editors], { direct: ['Editor'] });
    expect(rolePatch(current, { Editor: false }, false)).toEqual({
      Editor: false,
    });
  });

  it('shows a role from an unreported source read-only and always sends false for it', () => {
    const current = splitRoles(['Reader', 'Reviewer'], [], {
      unreported: ['Reader'],
    });
    expect(rolePatch(current, { Reader: false }, false)).toEqual({});
    expect(rolePatch(current, { Reader: true }, false)).toEqual({});
    expect(rolePatch(current, { Reviewer: false }, false)).toEqual({
      Reviewer: false,
      Reader: false,
    });
  });

  it('throws for roles that were not split with their groups', () => {
    const unresolved = splitRoles(['Editor'], [], { unresolved: true });
    expect(() => rolePatch(unresolved, { Reviewer: true }, false)).toThrow();
  });
});

describe('groupRolesToSave', () => {
  const index = buildGroupIndex([
    node('Editors', ['Editor'], ['Press']),
    node('Press', ['Editor', 'Contributor', 'Authenticated']),
    node('a', [], ['b']),
    node('b', [], ['a']),
  ]);

  it("never saves the parents' roles as the group's own", () => {
    expect(groupRolesToSave('Press', ['Editor', 'Contributor'], index)).toEqual(
      ['Contributor'],
    );
  });

  it('drops pseudo-roles and duplicates', () => {
    expect(
      groupRolesToSave(
        'Editors',
        ['Editor', 'Editor', 'Owner', 'Authenticated'],
        index,
      ),
    ).toEqual(['Editor']);
  });

  it('throws for a group in a loop and for an unknown group', () => {
    expect(() => groupRolesToSave('a', [], index)).toThrow(/loop/);
    expect(() => groupRolesToSave('x', [], index)).toThrow();
  });
});
