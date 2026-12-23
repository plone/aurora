import config from '@plone/registry';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { createSlatePlugin, type Value } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BaseBasicBlocksKit } from '../basic-blocks-base-kit';
import { getInsertableInnerBlocks } from '../containers';
import { resolveSlashMenuGroups } from '../slash-menu';
import { turnIntoGrid } from './editor-transforms';
import { handleGridKeyDown } from './grid-editor-plugin';
import { GridKit } from './grid-kit';
import { setGridColumnCount } from './transforms';

const blocks = config.blocks as unknown as Record<string, unknown>;
const saved = blocks.blocksConfig;

beforeAll(() => {
  blocks.blocksConfig = {
    image: { id: 'image', title: 'Image' },
    teaser: { id: 'teaser', title: 'Teaser' },
  };
});

afterAll(() => {
  blocks.blocksConfig = saved;
});

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const block = (type: string) => ({
  type: PLONE_BLOCK_TYPE,
  '@type': type,
  children: [{ text: '' }],
});
const image = () => block('image');
const teaser = () => block('teaser');
const grid = (...columns: object[][]) => ({
  type: 'grid',
  id: 'g',
  gap: 'm',
  stack: true,
  children: columns.map((children, index) => ({
    type: 'grid_column',
    id: `c${index}`,
    size: 1,
    children,
  })),
});

const createEditor = (
  value: object[],
  { normalize = true, ...options }: Record<string, unknown> = {},
) => {
  const editor = createPlateEditor({
    plugins: [
      ...BaseBasicBlocksKit,
      createSlatePlugin({
        key: PLONE_BLOCK_TYPE,
        node: { isElement: true, isVoid: true, type: PLONE_BLOCK_TYPE },
      }),
      ...GridKit.map((plugin: any) =>
        plugin.key === 'grid'
          ? plugin.configure({ options: { singleBlock: true, ...options } })
          : plugin,
      ),
    ],
    value: structuredClone(value) as Value,
  });
  if (normalize) editor.tf.normalize({ force: true });
  return editor as any;
};

/** The page in short: text as it is, Plone blocks as `<type>`, grids as lists. */
const outline = (nodes: any[]): unknown[] =>
  nodes.map((node) => {
    if (node.type === 'grid') {
      return node.children.map((column: any) => outline(column.children));
    }
    if (node.type === PLONE_BLOCK_TYPE) return `<${node['@type']}>`;
    return node.children.map((child: any) => child.text).join('');
  });

const caret = (editor: any, path: number[]) =>
  editor.tf.select(editor.api.end(path));

const menu = (editor: any, path: number[]) =>
  resolveSlashMenuGroups(editor, undefined, {
    hasTitleBlock: true,
    container: {
      type: 'grid',
      availableBlocks: getInsertableInnerBlocks(editor, path),
    },
  })
    .flatMap((group) => group.items)
    .map((item) => item.value);

describe('what the slash menu offers in a column', () => {
  it('offers Plone blocks and text in an empty column', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    expect(menu(editor, [0, 0, 0])).toEqual(
      expect.arrayContaining(['p', 'h2', 'block_image', 'block_teaser']),
    );
  });

  it('counts a column as empty while the slash menu is open in it', () => {
    const line = {
      type: 'p',
      children: [
        { text: '' },
        { type: 'slash_input', children: [{ text: '' }] },
        { text: '' },
      ],
    };
    const editor = createEditor([grid([line], [p('')])], { normalize: false });
    expect(menu(editor, [0, 0, 0])).toContain('block_image');
  });

  it('only offers text in a column with text', () => {
    const editor = createEditor([grid([p('Text'), p('')], [p('')])]);
    const offered = menu(editor, [0, 0, 1]);
    expect(offered).toEqual(expect.arrayContaining(['p', 'h2']));
    expect(offered.filter((value) => value.startsWith('block_'))).toEqual([]);
  });

  it('offers Plone blocks next to text without the option', () => {
    const editor = createEditor([grid([p('Text'), p('')], [p('')])], {
      singleBlock: false,
    });
    expect(menu(editor, [0, 0, 1])).toContain('block_image');
  });
});

describe('adding blocks to a column', () => {
  it('puts a block in an empty column, without a blank line', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 0, 0]);
    editor.tf.insertNodes(image(), { at: [0, 0, 1], select: true });
    expect(outline(editor.children)).toEqual([[['<image>'], ['']]]);
  });

  it('keeps several paragraphs in a text column', () => {
    const editor = createEditor([grid([p('One')], [p('')])]);
    caret(editor, [0, 0, 0]);
    editor.tf.insertBreak();
    editor.tf.insertText('Two');
    expect(outline(editor.children)).toEqual([[['One', 'Two'], ['']]]);
  });

  it('puts a second block after the grid', () => {
    const editor = createEditor([grid([image()], [p('Text')]), p('After')]);
    editor.tf.insertNodes(teaser(), { at: [0, 0, 1] });
    editor.tf.insertNodes(image(), { at: [0, 1, 1] });
    expect(outline(editor.children)).toEqual([
      [['<image>'], ['Text']],
      '<image>',
      '<teaser>',
      'After',
    ]);
  });

  it('puts text next to a block after the grid', () => {
    const editor = createEditor([grid([image()], [p('')])]);
    editor.tf.insertNodes(p('Text'), { at: [0, 0, 1] });
    expect(outline(editor.children)).toEqual([[['<image>'], ['']], 'Text']);
  });

  it('keeps what fits of a paste, and the rest after the grid, in order', () => {
    const editor = createEditor([grid([p('Text')], [p('')])]);
    caret(editor, [0, 0, 0]);
    editor.tf.insertFragment([p(' A'), image(), p('B'), teaser()]);
    expect(outline(editor.children)).toEqual([
      [['Text A', 'B'], ['']],
      '<image>',
      '<teaser>',
    ]);
  });

  it('pastes a block in an empty column', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 1, 0]);
    editor.tf.insertFragment([image(), teaser()]);
    expect(outline(editor.children)).toEqual([[[''], ['<image>']], '<teaser>']);
  });

  it('keeps a pasted grid whole, after the grid', () => {
    const editor = createEditor([grid([p('Text')], [p('')])]);
    caret(editor, [0, 0, 0]);
    editor.tf.insertFragment([grid([p('A')], [image()])]);
    expect(outline(editor.children)).toEqual([
      [['Text'], ['']],
      [['A'], ['<image>']],
    ]);
  });

  it('undoes an insertion after the grid in one step', () => {
    const editor = createEditor([grid([image()], [p('')])]);
    editor.tf.insertNodes(teaser(), { at: [0, 0, 1] });
    editor.tf.undo();
    expect(outline(editor.children)).toEqual([[['<image>'], ['']]]);
  });

  it('does nothing on Enter in a column with a block', () => {
    const editor = createEditor([grid([image()], [p('Text')])]);
    const event = { key: 'Enter', preventDefault: () => {} } as any;
    caret(editor, [0, 0, 0]);
    expect(handleGridKeyDown(editor, event)).toBe(true);
    caret(editor, [0, 1, 0]);
    expect(handleGridKeyDown(editor, event)).toBe(false);
  });
});

describe('emptying a column', () => {
  it.each(['Backspace', 'Delete'])('removes its block on %s', (key) => {
    const editor = createEditor([grid([p('Text')], [image()])]);
    caret(editor, [0, 1, 0]);
    const event = { key, preventDefault: () => {} } as any;
    expect(handleGridKeyDown(editor, event)).toBe(true);
    expect(outline(editor.children)).toEqual([[['Text'], ['']]]);
    expect(menu(editor, [0, 1, 0])).toContain('block_teaser');
  });

  it('keeps the block on Backspace without the option', () => {
    const editor = createEditor([grid([image()])], { singleBlock: false });
    caret(editor, [0, 0, 0]);
    handleGridKeyDown(editor, {
      key: 'Backspace',
      preventDefault: () => {},
    } as any);
    expect(outline(editor.children)).toEqual([[['<image>']]]);
  });
});

describe('existing content that breaks the rule', () => {
  const mixed = () => grid([image(), p('Text'), teaser()], [image(), image()]);

  it('stays as it is, also when its text changes', () => {
    const editor = createEditor([mixed()]);
    caret(editor, [0, 0, 1]);
    editor.tf.insertText('!');
    editor.tf.insertBreak();
    expect(outline(editor.children)).toEqual([
      [
        ['<image>', 'Text!', '', '<teaser>'],
        ['<image>', '<image>'],
      ],
    ]);
  });

  it('gets no more Plone blocks', () => {
    const editor = createEditor([mixed()]);
    expect(menu(editor, [0, 0, 1])).not.toContain('block_image');
  });
});

describe('changing the grid', () => {
  it('moves the blocks of removed columns after the grid', () => {
    const editor = createEditor([
      grid([p('One')], [image()], [teaser()], [p('Four')]),
      p('After'),
    ]);
    setGridColumnCount(editor, [0], 2);
    expect(outline(editor.children)).toEqual([
      [['One'], ['<image>']],
      '<teaser>',
      'Four',
      'After',
    ]);
  });

  it('moves them into the last column when it is empty', () => {
    const editor = createEditor([grid([p('One')], [p('')], [image()])]);
    setGridColumnCount(editor, [0], 2);
    expect(outline(editor.children)).toEqual([[['One'], ['<image>']]]);
  });

  it('keeps the blocks of columns beyond the maximum', () => {
    const editor = createEditor(
      [grid([p('One')], [image()], [teaser()], [image()])],
      { maxColumns: 2 },
    );
    expect(outline(editor.children)).toEqual([
      [['One'], ['<image>']],
      '<teaser>',
      '<image>',
    ]);
  });

  it('gives each block a column when turning blocks into a grid', () => {
    const editor = createEditor(
      [p('One'), p('Two'), image(), teaser(), p('Last')],
      { maxColumns: 3 },
    );
    editor.tf.select({
      anchor: editor.api.start([0]),
      focus: editor.api.end([4]),
    });
    expect(turnIntoGrid(editor)).toBe(true);
    expect(outline(editor.children)).toEqual([
      [['One', 'Two'], ['<image>'], ['<teaser>']],
      'Last',
    ]);
  });
});
