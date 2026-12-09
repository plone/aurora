import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  completeSurfaceStyle,
  findCyclicThemeReferences,
  toSurfaceAttribute,
  warnOfCyclicThemeReferences,
} from './block-theme-surface';

describe('the surface of a block theme', () => {
  it('marks a block whose theme sets its background and its text colour', () => {
    expect(
      toSurfaceAttribute({
        '--theme-color': '#f5deb3',
        '--theme-foreground-color': '#000',
      }),
    ).toEqual({ 'data-surface': 'block' });
  });

  it('does not mark a block without both', () => {
    expect(toSurfaceAttribute({ '--theme-color': '#f5deb3' })).toEqual({});
    expect(toSurfaceAttribute({ '--theme-foreground-color': '#000' })).toEqual(
      {},
    );
    expect(toSurfaceAttribute({ '--block-width': '100%' })).toEqual({});
    expect(toSurfaceAttribute({})).toEqual({});
  });
});

describe('completing the style of a block theme', () => {
  const surface = {
    '--theme-color': '#f5deb3',
    '--theme-foreground-color': '#000',
  };

  it('sets the optional properties the style leaves out to initial', () => {
    expect(completeSurfaceStyle(surface)).toEqual({
      ...surface,
      '--theme-low-contrast-foreground-color': 'initial',
      '--theme-high-contrast-color': 'initial',
      '--theme-accent-color': 'initial',
      '--theme-accent-foreground-color': 'initial',
    });
  });

  it('keeps the optional properties the style sets', () => {
    expect(
      completeSurfaceStyle({ ...surface, '--theme-accent-color': 'red' }),
    ).toMatchObject({
      '--theme-accent-color': 'red',
      '--theme-high-contrast-color': 'initial',
    });
  });

  it('leaves a style that is not a surface alone', () => {
    const style = { '--theme-color': '#f5deb3', '--block-width': '100%' };
    expect(completeSurfaceStyle(style)).toBe(style);
  });
});

describe('the cyclic references of a block theme', () => {
  it('finds the tokens that follow the theme on the element', () => {
    expect(
      findCyclicThemeReferences({
        '--theme-color': 'var(--background)',
        '--theme-foreground-color': 'var(--foreground, #000)',
        '--theme-accent-color': 'var(--border)',
        '--theme-high-contrast-color': 'var(--input)',
        '--theme-low-contrast-foreground-color': 'var(--muted-foreground)',
        '--other': 'var(--muted)',
      }),
    ).toEqual([
      '--background',
      '--foreground',
      '--border',
      '--input',
      '--muted-foreground',
      '--muted',
    ]);
  });

  it('tells --card from --card-foreground', () => {
    expect(findCyclicThemeReferences({ a: 'var(--card)' })).toEqual(['--card']);
    expect(findCyclicThemeReferences({ a: 'var(--card-foreground)' })).toEqual([
      '--card-foreground',
    ]);
  });

  it('accepts the roles, the brand and colours', () => {
    expect(
      findCyclicThemeReferences({
        '--theme-color': 'var(--primary)',
        '--theme-foreground-color': 'var(--primary-foreground)',
        '--theme-accent-color': 'var(--brand)',
        '--other': '#fff',
      }),
    ).toEqual([]);
  });
});

describe('the warning for a cyclic block theme', () => {
  afterEach(() => vi.restoreAllMocks());

  it('warns once per distinct style', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const style = { '--theme-color': 'var(--background)' };
    warnOfCyclicThemeReferences(style);
    warnOfCyclicThemeReferences({ ...style });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('--background');
    warnOfCyclicThemeReferences({ '--theme-color': 'var(--foreground)' });
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('does not warn without a cycle', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnOfCyclicThemeReferences({ '--theme-color': 'var(--primary)' });
    expect(warn).not.toHaveBeenCalled();
  });
});
