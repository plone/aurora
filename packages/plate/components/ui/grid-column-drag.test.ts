import { describe, expect, it } from 'vitest';

import { getDropSide } from './grid-column-drag';

describe('getDropSide', () => {
  it('lands after a column when it comes from its left', () => {
    expect(getDropSide(0, 2)).toBe('right');
    expect(getDropSide(1, 2)).toBe('right');
  });

  it('lands before a column when it comes from its right', () => {
    expect(getDropSide(2, 0)).toBe('left');
    expect(getDropSide(2, 1)).toBe('left');
  });
});
