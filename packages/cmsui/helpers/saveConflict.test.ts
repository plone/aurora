import { describe, expect, it } from 'vitest';
import { overwritesChanges, splitOriginal, withOriginal } from './saveConflict';

const BEFORE = '2027-01-01T10:00:00+00:00';
const AFTER = '2027-01-01T10:05:00+00:00';

const overwrites = (
  name: string,
  values: { original?: unknown; now?: unknown; mine: unknown },
  modified = AFTER,
) =>
  overwritesChanges(
    { [name]: values.mine },
    { [name]: values.original, modified: BEFORE },
    { [name]: values.now, modified } as any,
  );

const paragraph = (text: string, id?: string) => ({
  type: 'p',
  id,
  children: [{ text }],
});
const blocks = (...value: unknown[]) => ({ main: { '@type': 'plate', value } });

describe('saveConflict', () => {
  it('sends the original values of the changed fields only', () => {
    const data = withOriginal(
      { title: 'New' },
      { title: 'Old', description: 'Same', modified: BEFORE },
    );
    expect(splitOriginal(data)).toEqual({
      changes: { title: 'New' },
      original: { title: 'Old', modified: BEFORE },
    });
    expect(splitOriginal({ title: 'New' })).toEqual({
      changes: { title: 'New' },
      original: undefined,
    });
  });

  it.each([
    ['a value that someone else changed', 'Old', 'Theirs', true],
    ['a value that is the same', 'Old', 'Old', false],
    ['the same change', 'Old', 'Mine', false],
    ['a value that was and is empty', undefined, null, false],
  ])('compares %s', (_, original, now, expected) => {
    expect(overwrites('title', { original, now, mine: 'Mine' })).toBe(expected);
  });

  it('ignores another value without a new date: it comes from elsewhere', () => {
    expect(
      overwrites(
        'related',
        {
          original: [{ title: 'Old' }],
          now: [{ title: 'Renamed' }],
          mine: [],
        },
        BEFORE,
      ),
    ).toBe(false);
  });

  it('ignores what the blocks editor changes by itself', () => {
    const original = blocks(paragraph('Text', 'a'));
    const mine = blocks(paragraph('Mine', 'a'), paragraph('', 'x'));
    const opened = blocks(paragraph('Text', 'b'), paragraph('', 'y'));
    expect(overwrites('blocks', { original, now: opened, mine })).toBe(false);

    const theirs = blocks(paragraph('Theirs', 'a'), paragraph('', 'y'));
    expect(overwrites('blocks', { original, now: theirs, mine })).toBe(true);
  });

  it('tells apart the ids in the data of a block', () => {
    const video = (id: string) =>
      blocks({ type: 'video', data: { id }, children: [{ text: '' }] });
    expect(
      overwrites('blocks', {
        original: video('one'),
        now: video('two'),
        mine: video('three'),
      }),
    ).toBe(true);
  });
});
