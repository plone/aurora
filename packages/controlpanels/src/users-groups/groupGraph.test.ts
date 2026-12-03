import { describe, expect, it } from 'vitest';
import {
  ancestors,
  buildGroupIndex,
  descendants,
  isInLoop,
  membershipsOf,
  viaChain,
  wouldCreateLoop,
} from './groupGraph';
import type { GroupNode } from './types';

const node = (
  id: string,
  roles: string[],
  memberGroups: string[] = [],
  title = id,
): GroupNode => ({
  id,
  title,
  roles,
  memberGroups,
  memberCount: memberGroups.length,
  isSpecial: id === 'AuthenticatedUsers',
});

// Newsroom is in Press office, which is in Editors. Plone reports the
// roles of a group with its parents' roles.
const nodes = [
  node('Editors', ['Editor', 'Authenticated'], ['Press']),
  node('Press', ['Editor', 'Contributor', 'Authenticated'], ['Newsroom']),
  node('Newsroom', ['Contributor', 'Editor', 'Authenticated']),
  node('Reviewers', ['Reviewer'], ['Ghost']),
];
const index = buildGroupIndex(nodes);

describe('buildGroupIndex', () => {
  it('finds the parents of each group from the members of the others', () => {
    expect(index.Press.parents).toEqual(['Editors']);
    expect(index.Newsroom.parents).toEqual(['Press']);
    expect(index.Editors.parents).toEqual([]);
  });

  it("works out each group's own roles along a two-level chain", () => {
    expect(index.Editors.ownRoles).toEqual(['Editor']);
    expect(index.Press.ownRoles).toEqual(['Contributor']);
    // Plone reports Press's roles too, but Newsroom has none of its own.
    expect(index.Newsroom.ownRoles).toEqual([]);
  });

  it('drops pseudo-roles and unknown member ids', () => {
    expect(index.Editors.roles).toEqual(['Editor']);
    expect(index.Reviewers.memberGroups).toEqual([]);
  });
});

describe('ancestors and descendants', () => {
  it('follow any chain', () => {
    expect([...ancestors('Newsroom', index)].sort()).toEqual([
      'Editors',
      'Press',
    ]);
    expect([...descendants('Editors', index)].sort()).toEqual([
      'Newsroom',
      'Press',
    ]);
  });

  it('end in a loop and tell it', () => {
    const loop = buildGroupIndex([
      node('a', [], ['b']),
      node('b', [], ['a']),
      node('self', [], ['self']),
    ]);
    expect([...ancestors('a', loop)].sort()).toEqual(['a', 'b']);
    expect(isInLoop('a', loop)).toBe(true);
    expect(isInLoop('self', loop)).toBe(true);
    expect(isInLoop('Press', index)).toBe(false);
  });
});

describe('wouldCreateLoop', () => {
  it('is true for the group itself and for a group that already contains it', () => {
    expect(wouldCreateLoop('Press', 'Press', index)).toBe(true);
    // Editors contains Press: putting Editors inside Press loops.
    expect(wouldCreateLoop('Press', 'Editors', index)).toBe(true);
    expect(wouldCreateLoop('Newsroom', 'Editors', index)).toBe(true);
  });

  it('is false for a descendant or an unrelated group', () => {
    expect(wouldCreateLoop('Editors', 'Newsroom', index)).toBe(false);
    expect(wouldCreateLoop('Editors', 'Reviewers', index)).toBe(false);
  });
});

describe('membershipsOf', () => {
  it('tells direct memberships from nested ones, with the group between', () => {
    expect(
      membershipsOf(
        ['Editors', 'Press', 'Newsroom', 'AuthenticatedUsers'],
        index,
      ),
    ).toEqual([
      {
        id: 'Editors',
        title: 'Editors',
        nested: true,
        via: { id: 'Press', title: 'Press' },
      },
      {
        id: 'Press',
        title: 'Press',
        nested: true,
        via: { id: 'Newsroom', title: 'Newsroom' },
      },
      { id: 'Newsroom', title: 'Newsroom', nested: false },
    ]);
  });

  it('shows a group missing from the index as direct, with its id as title', () => {
    expect(membershipsOf(['Gone'], index)).toEqual([
      { id: 'Gone', title: 'Gone', nested: false },
    ]);
  });
});

describe('viaChain', () => {
  const memberships = membershipsOf(['Editors', 'Press', 'Newsroom'], index);

  it('goes from a membership down to the direct group', () => {
    expect(viaChain('Editors', memberships).map((g) => g.id)).toEqual([
      'Editors',
      'Press',
      'Newsroom',
    ]);
    expect(viaChain('Newsroom', memberships).map((g) => g.id)).toEqual([
      'Newsroom',
    ]);
  });

  it('stops in a loop', () => {
    const loop = buildGroupIndex([node('a', [], ['b']), node('b', [], ['a'])]);
    expect(
      viaChain('a', membershipsOf(['a', 'b'], loop)).map((g) => g.id),
    ).toEqual(['a', 'b']);
  });
});
