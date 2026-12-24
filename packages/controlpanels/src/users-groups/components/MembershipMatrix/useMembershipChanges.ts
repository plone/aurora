import { useEffect, useRef, useState } from 'react';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import type { Message } from '../../../provider/messages';
import type { CellChange } from './matrix';

export interface ChangeSettled {
  userId: string;
  groupId: string;
  isMember: boolean;
  /** Why it failed. */
  failure?: { message: Message; details: string };
}

/**
 * Saves changes of memberships as they are made. The ones of the same group
 * go one after the other, so quick clicks don't overlap in Plone. Once none
 * is left, `onIdle` reads what Plone has.
 */
export function useMembershipChanges({
  onSettled,
  onIdle,
}: {
  /** Says what went wrong, for the cell. */
  onSettled: (change: ChangeSettled) => string | undefined;
  onIdle: () => void;
}) {
  const driver = useUsersGroupsDriver();
  const [changes, setChanges] = useState<CellChange[]>([]);
  // Counts the saved changes: users read at a version have the ones up to it.
  const version = useRef(0);
  const running = useRef(0);
  const queues = useRef(new Map<string, Promise<void>>());
  const latest = useRef({ onSettled, onIdle });
  useEffect(() => {
    latest.current = { onSettled, onIdle };
  });

  const put = (change: CellChange) =>
    setChanges((current) => [
      ...current.filter(
        ({ userId, groupId }) =>
          userId !== change.userId || groupId !== change.groupId,
      ),
      change,
    ]);

  const change = (userId: string, groupId: string, isMember: boolean) => {
    const cell = { userId, groupId, isMember };
    put({ ...cell, status: 'saving' });
    running.current++;
    const save = async () => {
      try {
        await driver.changeMembers(groupId, { [userId]: isMember });
        put({ ...cell, status: 'saved', version: ++version.current });
        latest.current.onSettled(cell);
      } catch (error) {
        const failure = toFailure(error);
        put({
          ...cell,
          status: 'failed',
          error: latest.current.onSettled({ ...cell, failure }),
        });
      }
      if (--running.current === 0) latest.current.onIdle();
    };
    queues.current.set(
      groupId,
      (queues.current.get(groupId) ?? Promise.resolve()).then(save),
    );
  };

  const failed = changes.filter(({ status }) => status === 'failed');

  return {
    changes,
    change,
    version,
    failed,
    retryFailed: () =>
      failed.forEach(({ userId, groupId, isMember }) =>
        change(userId, groupId, isMember),
      ),
    dismissFailed: () =>
      setChanges((current) =>
        current.filter(({ status }) => status !== 'failed'),
      ),
  };
}
