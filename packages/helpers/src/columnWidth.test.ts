import { describe, expect, it } from 'vitest';
import { parseColumnWidth } from './columnWidth';

describe('parseColumnWidth', () => {
  it('reads a percentage as a share', () => {
    expect(parseColumnWidth('50%')).toBe(0.5);
    expect(parseColumnWidth('33.33%')).toBeCloseTo(0.3333);
    expect(parseColumnWidth(' 25 % ')).toBe(0.25);
    expect(parseColumnWidth('100%')).toBe(1);
  });

  it('gives the full width for anything it cannot read', () => {
    expect(parseColumnWidth(undefined)).toBe(1);
    expect(parseColumnWidth('')).toBe(1);
    expect(parseColumnWidth('300px')).toBe(1);
    expect(parseColumnWidth('0%')).toBe(1);
    expect(parseColumnWidth('150%')).toBe(1);
    expect(parseColumnWidth(50)).toBe(1);
  });
});
