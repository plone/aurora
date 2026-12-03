import { AUTHENTICATED_USERS, isPseudoRole } from './constants';
import type { GroupMembership, GroupNode, GroupRef } from './types';

export { AUTHENTICATED_USERS };

export interface GroupIndexEntry extends GroupNode {
  /** Groups this one is a direct member of. */
  parents: string[];
  /** `roles` minus the roles of its parents (approximate, like users' direct roles). */
  ownRoles: string[];
}

export type GroupIndex = Record<string, GroupIndexEntry>;

const sortedUnique = (values: Iterable<string>) => [...new Set(values)].sort();

/**
 * The groups by id, with the groups each one is in and the roles it holds
 * itself. Plone reports a group's members, not the groups it belongs to, so
 * the parents come from the whole graph.
 */
export function buildGroupIndex(nodes: readonly GroupNode[]): GroupIndex {
  const parents = new Map<string, string[]>();
  for (const node of nodes) {
    for (const member of node.memberGroups) {
      parents.set(member, [...(parents.get(member) ?? []), node.id]);
    }
  }
  const roles = new Map(
    nodes.map((node) => [
      node.id,
      node.roles.filter((role) => !isPseudoRole(role)),
    ]),
  );
  const index: GroupIndex = {};
  for (const node of nodes) {
    const own = parents.get(node.id) ?? [];
    // Parents' reported roles are already transitive, so direct parents suffice.
    const inherited = new Set(own.flatMap((id) => roles.get(id) ?? []));
    index[node.id] = {
      ...node,
      roles: sortedUnique(roles.get(node.id) ?? []),
      memberGroups: node.memberGroups.filter((id) => roles.has(id)),
      parents: sortedUnique(own),
      ownRoles: sortedUnique(
        (roles.get(node.id) ?? []).filter((role) => !inherited.has(role)),
      ),
    };
  }
  return index;
}

/** Walks `next` from `start`; includes `start` only when a chain leads back to it. */
function reach(
  start: string,
  next: (id: string) => readonly string[],
): Set<string> {
  const found = new Set<string>();
  const queue = [...next(start)];
  while (queue.length) {
    const id = queue.pop() as string;
    if (found.has(id)) continue;
    found.add(id);
    queue.push(...next(id));
  }
  return found;
}

/** Every group `groupId` is in, through any chain; includes `groupId` only when it's in a loop. */
export function ancestors(groupId: string, index: GroupIndex): Set<string> {
  return reach(groupId, (id) => index[id]?.parents ?? []);
}

/** Every group inside `groupId`, through any chain; includes `groupId` only when it's in a loop. */
export function descendants(groupId: string, index: GroupIndex): Set<string> {
  return reach(groupId, (id) => index[id]?.memberGroups ?? []);
}

/** Whether `groupId` is inside itself, through any chain. */
export function isInLoop(groupId: string, index: GroupIndex): boolean {
  return ancestors(groupId, index).has(groupId);
}

/** Adding `candidate` as a member of `target` would create a loop: it's `target` itself or already contains it. */
export function wouldCreateLoop(
  targetGroupId: string,
  candidateGroupId: string,
  index: GroupIndex,
): boolean {
  return (
    candidateGroupId === targetGroupId ||
    ancestors(targetGroupId, index).has(candidateGroupId)
  );
}

/**
 * A user's groups (all of them, as Plone lists them), told apart into direct
 * and through another group. A user who is both directly in G and in a group
 * inside G shows as nested (accepted approximation).
 */
export function membershipsOf(
  groupIds: readonly string[],
  index: GroupIndex,
): GroupMembership[] {
  const ids = groupIds.filter((id) => id !== AUTHENTICATED_USERS);
  const titleOf = (id: string) => index[id]?.title ?? id;
  return ids.map((id) => {
    const via = ids
      .filter(
        (other) => other !== id && index[id]?.memberGroups.includes(other),
      )
      .map((other): GroupRef => ({ id: other, title: titleOf(other) }))
      .sort((a, b) => a.title.localeCompare(b.title))[0];
    return {
      id,
      title: titleOf(id),
      nested: !!via,
      ...(via ? { via } : {}),
    };
  });
}

/** The chain from a membership down to the user's direct group: "Editors <- Press office". Cycle-safe. */
export function viaChain(
  groupId: string,
  memberships: readonly GroupMembership[],
): GroupRef[] {
  const byId = new Map(
    memberships.map((membership) => [membership.id, membership]),
  );
  const chain: GroupRef[] = [];
  const seen = new Set<string>();
  let current = byId.get(groupId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push({ id: current.id, title: current.title });
    current = current.via ? byId.get(current.via.id) : undefined;
  }
  return chain;
}
