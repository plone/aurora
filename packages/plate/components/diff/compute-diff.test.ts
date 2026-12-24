import type { Descendant, TElement, Value } from 'platejs';
import { describe, expect, it } from 'vitest';
import { BlockBaseEditorKit } from '../editor/block-editor-base-kit';
import {
  diffText,
  diffValues,
  getDiffOperation,
  hasChanges,
  sideOf,
} from './compute-diff';

const text = (value: string, marks = {}) => ({ text: value, ...marks });
const node = (id: string, type: string, ...children: Descendant[]) =>
  ({ id, type, children }) as TElement;
const p = (id: string, value: string) => node(id, 'p', text(value));
const link = (url: string, value: string) =>
  ({ type: 'a', url, children: [text(value)] }) as TElement;

const diff = (base: Value, compare: Value) =>
  diffValues(base, compare, { plugins: BlockBaseEditorKit });

/** A short form: `-removed-`, `+added+`, `~changed~`. */
const show = (value: Descendant): string => {
  const mark = { insert: '+', delete: '-', update: '~' };
  const operation = getDiffOperation(value);
  const content =
    typeof value.text === 'string'
      ? value.text
      : (value as TElement).children.map(show).join('');
  const sign = operation ? mark[operation.type] : '';
  return `${sign}${content}${sign}`;
};
const shown = (base: Value, compare: Value) => diff(base, compare).map(show);

describe('diffText', () => {
  it('marks whole words', () => {
    expect(diffText('A small team', 'A smart team')).toEqual([
      { value: 'A ' },
      { value: 'small', removed: true },
      { value: 'smart', added: true },
      { value: ' team' },
    ]);
    expect(diffText('At 10:30', 'At 10:45')).toEqual([
      { value: 'At ' },
      { value: '10:30', removed: true },
      { value: '10:45', added: true },
    ]);
  });

  it('handles empty and equal texts', () => {
    expect(diffText('', 'a\nb')).toEqual([{ value: 'a\nb', added: true }]);
    expect(diffText('a', '')).toEqual([{ value: 'a', removed: true }]);
    expect(diffText('a', 'a')).toEqual([{ value: 'a' }]);
  });
});

describe('diffValues', () => {
  it('has no changes when only the ids or the editor defaults differ', () => {
    const value = diff(
      [p('a', 'One'), { type: 'p', children: [text('Two')] }],
      [{ ...p('a', 'One'), blockWidth: 'default' }, p('b', 'Two')],
    );
    expect(value.some(hasChanges)).toBe(false);
  });

  it('finds changed, added and removed blocks', () => {
    expect(
      shown(
        [p('a', 'A small team'), p('b', 'Same'), p('c', 'Gone')],
        [p('a', 'A big team'), p('d', 'New'), p('b', 'Same')],
      ),
    ).toEqual(['A -small-+big+ team', '+New+', 'Same', '-Gone-']);
  });

  it('compares a block with itself, and not with its new neighbor', () => {
    expect(
      shown([p('a', 'Our office')], [p('b', 'Hello'), p('a', 'Our offices')]),
    ).toEqual(['+Hello+', 'Our -office-+offices+']);
  });

  it('finds a change of the formatting', () => {
    const [changed] = diff(
      [node('a', 'p', text('Some words here'))],
      [
        node(
          'a',
          'p',
          text('Some '),
          text('words', { bold: true }),
          text(' here'),
        ),
      ],
    );
    expect(show(changed)).toBe('Some ~words~ here');
    expect(getDiffOperation(changed.children[1])).toMatchObject({
      type: 'update',
      newProperties: { bold: true },
    });
  });

  it('marks a word with another text and another formatting', () => {
    const [changed] = diff(
      [node('a', 'p', text('An old page'))],
      [
        node(
          'a',
          'p',
          text('An '),
          text('older', { bold: true }),
          text(' page'),
        ),
      ],
    );
    expect(show(changed)).toBe('An -old-+older+ page');
    expect(changed.children[1]).not.toHaveProperty('bold');
    expect(changed.children[2]).toHaveProperty('bold', true);
  });

  it('finds a block with another type and another text', () => {
    const [changed, ...rest] = diff(
      [p('a', 'Our place')],
      [node('a', 'h2', text('Our office'))],
    );
    expect(rest).toEqual([]);
    expect(show(changed)).toBe('~Our -place-+office+~');
    expect(getDiffOperation(changed)).toMatchObject({
      properties: { type: 'p' },
      newProperties: { type: 'h2' },
    });
  });

  it('shows a link with another target as changed', () => {
    const [changed] = diff(
      [node('a', 'p', text('See '), link('/a', 'this'), text('.'))],
      [node('a', 'p', text('See '), link('/b', 'this'), text('.'))],
    );
    expect(show(changed)).toBe('See ~this~.');
  });

  it('shows the settings of a block that changed', () => {
    const video = (url: string) =>
      ({ ...node('v', 'ploneBlock', text('')), '@type': 'video', url }) as any;
    const [changed] = diff([video('a')], [video('b')]);
    expect(getDiffOperation(changed)).toEqual({
      type: 'update',
      properties: { url: 'a' },
      newProperties: { url: 'b' },
    });
  });

  it('leaves out empty paragraphs', () => {
    expect(shown([p('a', 'One')], [p('a', 'One'), p('b', '')])).toEqual([
      'One',
    ]);
  });
});

describe('sideOf', () => {
  it('gives each version back', () => {
    const base = [
      node('a', 'p', text('See '), link('/a', 'this'), text(' small page')),
      p('b', 'Gone'),
    ];
    const compare = [
      node('a', 'h2', text('See '), link('/b', 'this'), text(' big page')),
      p('c', 'New'),
    ];
    const value = diff(base, compare);
    // A block that takes the place of another one has only one id.
    const added = ['id', 'diff', 'diffOperation', 'blockWidth'];
    const clean = (nodes: unknown[]) =>
      JSON.parse(
        JSON.stringify(nodes, (key, value) =>
          added.includes(key) ? undefined : value,
        ),
      );
    const side = (name: 'base' | 'compare') =>
      clean(value.flatMap((item) => sideOf(item, name) ?? []));
    // The texts can be in more pieces.
    const joined = (nodes: unknown[]) =>
      JSON.stringify(nodes).replaceAll('"},{"text":"', '');
    expect(joined(side('base'))).toBe(joined(clean(base)));
    expect(joined(side('compare'))).toBe(joined(clean(compare)));
  });
});
