import { describe, expect, it, vi } from 'vitest';
import { createSlateEditor, type Value } from 'platejs';

import { BaseAccordionKit } from '../components/editor/plugins/accordion/accordion-base-kit';
import { BaseGridKit } from '../components/editor/plugins/grid/grid-base-kit';
import {
  migrateVoltoAccordionBlock,
  migrateVoltoDescriptionBlock,
  migrateVoltoGridBlock,
  migrateVoltoTableBlock,
  migrateVoltoTextBlock,
  migrateVoltoTocBlock,
} from './index';

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const cell = (text: string, type = 'data') => ({
  key: text,
  type,
  value: [p(text)],
});
const migrateBlock = (block: Record<string, unknown>) =>
  (block.value as Value) ?? [];

/** The value once the editor has normalized it. */
const normalize = (value: Value) => {
  const editor = createSlateEditor({
    plugins: [...BaseGridKit, ...BaseAccordionKit],
    value: structuredClone(value),
    nodeId: false,
  });
  editor.tf.normalize({ force: true });
  return editor.children;
};

describe('migrateVoltoTextBlock', () => {
  it('gives the theme of the block to each node', () => {
    const block = { '@type': 'slate', theme: 'grey', value: [p('a'), p('b')] };

    expect(migrateVoltoTextBlock(block)).toEqual([
      { ...p('a'), theme: 'grey' },
      { ...p('b'), theme: 'grey' },
    ]);
    // The stored block doesn't change.
    expect(block.value).toEqual([p('a'), p('b')]);
  });

  it('leaves the nodes of a block without a theme as they are', () => {
    expect(migrateVoltoTextBlock({ value: [p('a')] })).toEqual([p('a')]);
  });

  it('returns nothing for a block without text', () => {
    expect(migrateVoltoTextBlock({ '@type': 'slate' })).toEqual([]);
    expect(migrateVoltoTextBlock({ theme: 'grey', value: [] })).toEqual([]);
  });
});

describe('migrateVoltoGridBlock', () => {
  const grid = {
    '@type': 'gridBlock',
    headline: ' Our work ',
    theme: 'grey',
    blocks: {
      a: { '@type': 'slate', value: [p('First')] },
      b: { '@type': 'empty' },
      hidden: { '@type': 'slate', value: [p('Not in the layout')] },
    },
    blocks_layout: { items: ['b', 'a', 'missing'] },
  };

  it('makes a column of each block, in the order of the layout', () => {
    expect(migrateVoltoGridBlock(grid, 'grid', migrateBlock)).toEqual([
      {
        type: 'grid',
        id: 'grid',
        headline: 'Our work',
        theme: 'grey',
        gap: 'm',
        stack: true,
        children: [
          { type: 'grid_column', id: 'b-column', size: 1, children: [p('')] },
          {
            type: 'grid_column',
            id: 'a-column',
            size: 1,
            children: [p('First')],
          },
        ],
      },
    ]);
  });

  it('makes a grid that the editor keeps as is', () => {
    const value = migrateVoltoGridBlock(grid, 'grid', migrateBlock);
    expect(normalize(value)).toEqual(value);
  });

  it('leaves out an empty grid, and other blocks', () => {
    expect(
      migrateVoltoGridBlock({ '@type': 'gridBlock' }, 'x', migrateBlock),
    ).toEqual([]);
    expect(
      migrateVoltoGridBlock({ ...grid, '@type': 'x' }, 'x', migrateBlock),
    ).toEqual([]);
  });
});

describe('migrateVoltoTableBlock', () => {
  const rows = [
    // Volto's view shows the first row as headers whatever its cells are.
    { key: '1', cells: [cell('A'), cell('B', 'header')] },
    { key: '2', cells: [cell('1', 'header'), { key: 'empty' }] },
  ];

  it('makes headers of the first row only', () => {
    expect(
      migrateVoltoTableBlock({ '@type': 'slateTable', table: { rows } }),
    ).toEqual([
      {
        type: 'table',
        children: [
          {
            type: 'tr',
            children: [
              { type: 'th', children: [p('A')] },
              { type: 'th', children: [p('B')] },
            ],
          },
          {
            type: 'tr',
            children: [
              { type: 'td', children: [p('1')] },
              { type: 'td', children: [p('')] },
            ],
          },
        ],
      },
    ]);
  });

  it("leaves out the first row if it's hidden, as Volto's view", () => {
    const [table] = migrateVoltoTableBlock({
      '@type': 'slateTable',
      table: { hideHeaders: true, rows },
    });
    expect(table.children).toHaveLength(1);
    expect(table.children).toMatchObject([
      { children: [{ type: 'td' }, { type: 'td' }] },
    ]);
  });

  it('wraps the text of a cell without a block in a paragraph', () => {
    const text = [{ text: 'Bold', bold: true }];
    const [table] = migrateVoltoTableBlock({
      '@type': 'slateTable',
      table: { rows: [{ cells: [{ value: text }] }] },
    });
    expect(table).toMatchObject({
      children: [{ children: [{ children: [{ type: 'p', children: text }] }] }],
    });
  });
});

describe('migrateVoltoTocBlock', () => {
  const toc = { type: 'toc', children: [{ text: '' }] };

  it('keeps a shown title as a paragraph in bold', () => {
    expect(
      migrateVoltoTocBlock({ '@type': 'toc', title: 'On this page' }),
    ).toEqual([
      { type: 'p', children: [{ text: 'On this page', bold: true }] },
      toc,
    ]);
  });

  it('gives its theme to the title too', () => {
    expect(
      migrateVoltoTocBlock({ '@type': 'toc', title: 'Here', theme: 'grey' }),
    ).toMatchObject([
      { type: 'p', theme: 'grey' },
      { type: 'toc', theme: 'grey' },
    ]);
  });

  it('leaves out a hidden title', () => {
    expect(
      migrateVoltoTocBlock({ '@type': 'toc', title: 'X', hide_title: true }),
    ).toEqual([toc]);
  });
});

describe('migrateVoltoDescriptionBlock', () => {
  it('makes a paragraph of the description of the content', () => {
    const block = { '@type': 'description' };
    expect(migrateVoltoDescriptionBlock(block, 'About it')).toEqual([
      p('About it'),
    ]);
    expect(migrateVoltoDescriptionBlock(block, '')).toEqual([]);
    expect(migrateVoltoDescriptionBlock(block, undefined)).toEqual([]);
  });

  it('keeps its theme', () => {
    const block = { '@type': 'description', theme: 'grey' };
    expect(migrateVoltoDescriptionBlock(block, 'About it')).toEqual([
      { ...p('About it'), theme: 'grey' },
    ]);
  });
});

describe('migrateVoltoAccordionBlock', () => {
  const panel = (title: string, ...texts: string[]) => ({
    title,
    blocks: Object.fromEntries(
      texts.map((text) => [text, { '@type': 'slate', value: [p(text)] }]),
    ),
    blocks_layout: { items: texts },
  });
  const accordion = {
    '@type': 'accordion',
    title: 'Friendly name',
    data: {
      blocks: {
        one: panel('One', 'First', 'Second'),
        blank: panel(''),
        two: panel('Two'),
      },
      blocks_layout: { items: ['one', 'blank', 'two'] },
    },
  };

  it('makes a panel of each one with a title or content', () => {
    const migrateInner = vi.fn(migrateBlock);
    const value = migrateVoltoAccordionBlock(accordion, 'acc', migrateInner);

    expect(value).toEqual([
      {
        type: 'accordion',
        id: 'acc',
        exclusive: false,
        children: [
          {
            type: 'accordion_panel',
            id: 'one',
            startOpen: false,
            anchor: '',
            children: [
              { type: 'accordion_panel_title', children: [{ text: 'One' }] },
              {
                type: 'accordion_panel_content',
                children: [p('First'), p('Second')],
              },
            ],
          },
          {
            type: 'accordion_panel',
            id: 'two',
            startOpen: false,
            anchor: '',
            children: [
              { type: 'accordion_panel_title', children: [{ text: 'Two' }] },
              { type: 'accordion_panel_content', children: [p('')] },
            ],
          },
        ],
      },
    ]);
    expect(migrateInner).toHaveBeenCalledWith(
      accordion.data.blocks.one.blocks.First,
      'First',
    );
    expect(normalize(value)).toEqual(value);
  });

  it('keeps the headline and which panels are open', () => {
    expect(
      migrateVoltoAccordionBlock(
        {
          ...accordion,
          headline: 'Questions',
          collapsed: false,
          non_exclusive: false,
        },
        'acc',
        migrateBlock,
      ),
    ).toMatchObject([
      { type: 'h2', children: [{ text: 'Questions' }] },
      {
        exclusive: true,
        children: [{ startOpen: true }, { startOpen: false }],
      },
    ]);
  });

  it('gives its theme to the headline too', () => {
    expect(
      migrateVoltoAccordionBlock(
        { ...accordion, headline: 'Questions', theme: 'grey' },
        'acc',
        migrateBlock,
      ),
    ).toMatchObject([
      { type: 'h2', theme: 'grey' },
      { type: 'accordion', theme: 'grey' },
    ]);
  });

  it('leaves other accordion blocks alone', () => {
    expect(
      migrateVoltoAccordionBlock(
        { '@type': 'accordion', panels: [] },
        'acc',
        migrateBlock,
      ),
    ).toEqual([]);
  });
});
