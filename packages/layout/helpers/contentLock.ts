import type { LockInfo } from '@plone/types';

/** The user whose lock keeps others from changing an item. */
export interface LockHolder {
  name: string;
  /** When they locked the item, or their editor renewed the lock. */
  date?: string;
  /** Whether the lock can be taken from them. */
  stealable: boolean;
}

/** Who else than the user is editing the item, from its `lock`. */
export function getLockHolder(
  lock: Partial<LockInfo> | null | undefined,
  userId: string | undefined,
): LockHolder | null {
  if (!lock?.locked || lock.creator === userId) return null;
  return {
    name: lock.creator_name || lock.creator || '',
    date: lock.created,
    stealable: !!lock.stealable,
  };
}

/** The token of the user's own lock on the item, which a change needs. */
export function getOwnLockToken(
  lock: Partial<LockInfo> | null | undefined,
  userId: string | undefined,
): string | undefined {
  return lock?.locked && userId && lock.creator === userId
    ? lock.token
    : undefined;
}

/**
 * Whether Plone refused a change because of a lock: a 403 on saving the
 * fields, and a 423 on renaming the item.
 */
export const isLockedError = (error: unknown): boolean => {
  const { status, data } = (error ?? {}) as {
    status?: number;
    data?: { error?: { message?: unknown } };
  };
  return (
    status === 423 ||
    (status === 403 && data?.error?.message === 'Resource is locked.')
  );
};
