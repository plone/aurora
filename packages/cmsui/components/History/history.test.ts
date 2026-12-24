import { describe, expect, it } from 'vitest';
import {
  previousStates,
  previousVersion,
  relativeTime,
  stateChange,
  versionEntries,
  versionsToCompare,
} from './history';
import { history, now } from './fixtures';

const versions = versionEntries(history);

describe('history', () => {
  it('describes the workflow changes', () => {
    const states = previousStates(history);
    expect(history.map((entry, i) => stateChange(entry, states[i]))).toEqual([
      '',
      '',
      'Private → Published',
      '',
      'Private',
    ]);
  });

  it('finds the version before another one', () => {
    expect(previousVersion(versions, 2)?.version).toBe(1);
    expect(previousVersion(versions, 0)).toBeUndefined();
    expect(previousVersion(versions, 9)).toBeUndefined();
  });

  it.each([
    ['', { base: 1, compare: 2 }],
    ['base=0&compare=2', { base: 0, compare: 2 }],
    ['compare=1', { base: 0, compare: 1 }],
    ['base=99&compare=../x', { base: 1, compare: 2 }],
  ])('reads the versions to compare from "%s"', (params, expected) => {
    expect(versionsToCompare(versions, new URLSearchParams(params))).toEqual(
      expected,
    );
  });

  it('has nothing to compare with one version', () => {
    expect(
      versionsToCompare(versions.slice(0, 1), new URLSearchParams()),
    ).toBeUndefined();
  });

  it.each([
    ['2026-06-10T11:58:00+00:00', '2 minutes ago'],
    ['2026-06-09T12:00:00+00:00', 'yesterday'],
    ['2026-06-09T19:00:00+00:00', '17 hours ago'],
    ['2026-06-10T12:00:02+00:00', 'now'],
    ['unknown', 'unknown'],
  ])('shows %s as "%s"', (time, expected) => {
    expect(relativeTime(time, now, 'en')).toBe(expected);
  });
});
