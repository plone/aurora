import { describe, expect, it } from 'vitest';
import { getLockHolder, getOwnLockToken } from './contentLock';

const lock = {
  locked: true,
  stealable: true,
  creator: 'jane',
  creator_name: 'Jane Doe',
  created: '2026-12-30T10:00:00+00:00',
  token: 'abc',
};

describe('getLockHolder', () => {
  it('tells who else locked the item', () => {
    expect(getLockHolder(lock, 'john')).toEqual({
      name: 'Jane Doe',
      date: '2026-12-30T10:00:00+00:00',
      stealable: true,
    });
  });

  it('falls back to the id of a user without a name', () => {
    expect(getLockHolder({ ...lock, creator_name: '' }, 'john')?.name).toBe(
      'jane',
    );
  });

  it.each([
    ['the own lock', lock, 'jane'],
    ['an unlocked item', { locked: false, stealable: true }, 'john'],
    ['an item that cannot be locked', {}, 'john'],
    ['no lock information', undefined, 'john'],
  ])('is null for %s', (_, value, user) => {
    expect(getLockHolder(value, user)).toBeNull();
  });
});

describe('getOwnLockToken', () => {
  it('is the token of the own lock only', () => {
    expect(getOwnLockToken(lock, 'jane')).toBe('abc');
    expect(getOwnLockToken(lock, 'john')).toBeUndefined();
    expect(getOwnLockToken(lock, undefined)).toBeUndefined();
    expect(getOwnLockToken({ locked: false }, 'jane')).toBeUndefined();
  });
});
