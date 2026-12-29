import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import { createSlateEditor, type TElement } from 'platejs';

import {
  allowedTableWidths,
  columnCount,
  PastedTableWidthPlugin,
  widthForColumnCount,
  withPastedTableWidths,
} from './table-width-plugin';

const cell = (props: Record<string, unknown> = {}): TElement => ({
  type: 'td',
  children: [{ type: 'p', children: [{ text: '' }] }],
  ...props,
});

const table = (
  columns: number,
  props: Record<string, unknown> = {},
): TElement => ({
  type: 'table',
  children: [0, 1].map(() => ({
    type: 'tr',
    children: Array.from({ length: columns }, () => cell()),
  })),
  ...props,
});

describe('widthForColumnCount', () => {
  it('keeps tables with up to 5 columns in the reading column', () => {
    expect([1, 2, 3, 4, 5].map((n) => widthForColumnCount(n))).toEqual([
      'default',
      'default',
      'default',
      'default',
      'default',
    ]);
  });

  it('makes tables with 6 or 7 columns medium', () => {
    expect([6, 7].map((n) => widthForColumnCount(n))).toEqual([
      'medium',
      'medium',
    ]);
  });

  it('makes tables with 8 or 9 columns wide', () => {
    expect([8, 9].map((n) => widthForColumnCount(n))).toEqual([
      'layout',
      'layout',
    ]);
  });

  it('makes tables with 10 or more columns full width', () => {
    expect([10, 11, 25].map((n) => widthForColumnCount(n))).toEqual([
      'full',
      'full',
      'full',
    ]);
  });
});

describe('the steps the block width config allows', () => {
  it('are the table steps among the configured widths', () => {
    expect(allowedTableWidths(['narrow', 'full', 'default'])).toEqual([
      'default',
      'full',
    ]);
  });

  it('limit the step of a pasted table to the next narrower allowed one', () => {
    const steps = (allowed: ('default' | 'medium' | 'layout' | 'full')[]) =>
      [5, 6, 8, 10].map((n) => widthForColumnCount(n, allowed));
    expect(steps(['default'])).toEqual([
      'default',
      'default',
      'default',
      'default',
    ]);
    expect(steps(['default', 'layout'])).toEqual([
      'default',
      'default',
      'layout',
      'layout',
    ]);
  });
});

describe('columnCount', () => {
  it('counts the cells of the widest row', () => {
    const t = table(4);
    (t.children[1] as TElement).children.push(cell());
    expect(columnCount(t)).toBe(5);
  });

  it('counts merged cells with their span', () => {
    const t: TElement = {
      type: 'table',
      children: [
        { type: 'tr', children: [cell({ colSpan: 5 }), cell()] },
        { type: 'tr', children: [cell(), cell()] },
      ],
    };
    expect(columnCount(t)).toBe(6);
  });

  it('is 0 for a table without rows', () => {
    expect(columnCount({ type: 'table', children: [] })).toBe(0);
  });
});

describe('withPastedTableWidths', () => {
  it('stamps top-level tables with many columns', () => {
    const nodes = [
      { type: 'p', children: [{ text: '' }] },
      table(7),
      table(12),
    ];
    const result = withPastedTableWidths(nodes);
    expect(result.map((node) => (node as TElement).blockWidth)).toEqual([
      undefined,
      'medium',
      'full',
    ]);
    // The input is not changed.
    expect((nodes[1] as TElement).blockWidth).toBeUndefined();
  });

  it('leaves small tables and the fragment alone', () => {
    const nodes = [table(3), table(5)];
    expect(withPastedTableWidths(nodes)).toBe(nodes);
  });

  it('keeps the width of a table that has one (copied in the editor)', () => {
    const nodes = [table(8, { blockWidth: 'default' })];
    expect(withPastedTableWidths(nodes)).toBe(nodes);
  });

  it('uses the given table type', () => {
    const nodes = [{ ...table(8), type: 'my-table' }];
    expect(
      (withPastedTableWidths(nodes, 'my-table')[0] as TElement).blockWidth,
    ).toBe('layout');
  });
});

describe('PastedTableWidthPlugin', () => {
  const registryBlocks = config.blocks as Record<string, unknown>;
  const initial = registryBlocks.plateBlocksConfig;

  afterEach(() => {
    registryBlocks.plateBlocksConfig = initial;
  });

  const paste = (columns: number, widths?: string[]) => {
    registryBlocks.plateBlocksConfig = widths
      ? { table: { blockWidth: { defaultWidth: 'default', widths } } }
      : {};
    const editor = createSlateEditor({
      plugins: [PastedTableWidthPlugin],
      value: [{ type: 'p', children: [{ text: '' }] }],
      selection: {
        anchor: { path: [0, 0], offset: 0 },
        focus: { path: [0, 0], offset: 0 },
      },
    });
    editor.tf.insertFragment([table(columns)]);
    return editor.children.find((node) => node.type === 'table')?.blockWidth;
  };

  it('stamps a pasted table with an allowed step', () => {
    expect(paste(6, ['default', 'medium', 'layout', 'full'])).toBe('medium');
    expect(paste(10, ['default', 'layout'])).toBe('layout');
  });

  it('leaves the width alone when only the default is allowed', () => {
    expect(paste(12, ['default'])).toBeUndefined();
    expect(paste(12)).toBeUndefined();
  });
});
