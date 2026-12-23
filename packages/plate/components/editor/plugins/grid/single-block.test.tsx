import config from '@plone/registry';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { renderHook } from '@testing-library/react';
import { createSlatePlugin, type Value } from 'platejs';
import { createPlateEditor, Plate } from 'platejs/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { useBlockMenu } from '../../../../hooks/use-block-menu';
import { BaseBasicBlocksKit } from '../basic-blocks-base-kit';
import { turnIntoGrid } from './editor-transforms';
import { handleGridKeyDown } from './grid-editor-plugin';
import { GridKit } from './grid-kit';
import { clearColumn } from './column-actions';
import { setGridColumnCount } from './transforms';
import { isUnsetColumn, setTextColumn, syncTextColumn } from './unset-column';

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

const menu = (editor: any, path: number[], options?: { inText?: boolean }) =>
  renderHook(() => useBlockMenu(editor, path, options), {
    wrapper: ({ children }) => <Plate editor={editor}>{children}</Plate>,
  })
    .result.current.groups.flatMap((group) => group.items)
    .map((item) => item.value);

const key = (name: string) =>
  ({ key: name, preventDefault: () => {} }) as unknown as KeyboardEvent;

describe('the blocks to choose from', () => {
  it('are the Plone blocks and one text block in the block chooser', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    expect(menu(editor, [0, 0, 0]).sort()).toEqual([
      'block_image',
      'block_teaser',
      'p',
    ]);
  });

  it('are only text blocks in the slash menu', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    const offered = menu(editor, [0, 0, 0], { inText: true });
    expect(offered).toEqual(expect.arrayContaining(['p', 'h2', 'disc']));
    expect(offered.filter((value) => value.startsWith('block_'))).toEqual([]);
  });

  it('are all of them in both without the option', () => {
    const editor = createEditor([grid([p('')], [p('')])], {
      singleBlock: false,
    });
    for (const inText of [true, false]) {
      expect(menu(editor, [0, 0, 0], { inText })).toEqual(
        expect.arrayContaining(['p', 'h2', 'block_image']),
      );
    }
  });
});

describe('a column without a block', () => {
  const columnOf = (editor: any, index = 0) =>
    editor.children[0].children[index];

  it('takes no text', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 0, 0]);
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(true);
    for (const name of ['a', 'Enter', 'Backspace']) {
      expect(handleGridKeyDown(editor, key(name))).toBe(true);
    }
    editor.tf.insertText('a');
    expect(outline(editor.children)).toEqual([[[''], ['']]]);
  });

  it('is not special without the option', () => {
    const editor = createEditor([grid([p('')])], { singleBlock: false });
    caret(editor, [0, 0, 0]);
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(false);
    editor.tf.insertText('a');
    expect(outline(editor.children)).toEqual([[['a']]]);
  });

  it('takes text once text is chosen, until the caret leaves it empty', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 0, 0]);
    setTextColumn(editor, 'c0');
    syncTextColumn(editor, columnOf(editor));
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(false);
    editor.tf.insertText('a');
    editor.tf.deleteBackward('character');
    syncTextColumn(editor, columnOf(editor));
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(false);

    caret(editor, [0, 1, 0]);
    syncTextColumn(editor, columnOf(editor));
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(true);
  });

  it('is back after Backspace in an empty text column', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 0, 0]);
    setTextColumn(editor, 'c0');
    expect(handleGridKeyDown(editor, key('Backspace'))).toBe(true);
    expect(isUnsetColumn(editor, columnOf(editor))).toBe(true);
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

  it('puts the blocks of a pasted grid that do not fit after the grid', () => {
    const editor = createEditor([grid([p('Text')], [p('')])]);
    caret(editor, [0, 0, 0]);
    editor.tf.insertFragment([grid([p(' A')], [image()])]);
    expect(outline(editor.children)).toEqual([[['Text A'], ['']], '<image>']);
  });

  it('undoes an insertion after the grid in one step', () => {
    const editor = createEditor([grid([image()], [p('')])]);
    editor.tf.insertNodes(teaser(), { at: [0, 0, 1] });
    editor.tf.undo();
    expect(outline(editor.children)).toEqual([[['<image>'], ['']]]);
  });

  it('does nothing on Enter in a column with a block', () => {
    const editor = createEditor([grid([image()], [p('Text')])]);
    caret(editor, [0, 0, 0]);
    expect(handleGridKeyDown(editor, key('Enter'))).toBe(true);
    caret(editor, [0, 1, 0]);
    expect(handleGridKeyDown(editor, key('Enter'))).toBe(false);
  });
});

describe('emptying a column', () => {
  it.each(['Backspace', 'Delete'])('removes its block on %s', (name) => {
    const editor = createEditor([grid([p('Text')], [image()])]);
    caret(editor, [0, 1, 0]);
    expect(handleGridKeyDown(editor, key(name))).toBe(true);
    expect(outline(editor.children)).toEqual([[['Text'], ['']]]);
    expect(isUnsetColumn(editor, editor.children[0].children[1])).toBe(true);
  });

  it('keeps the block on Backspace without the option', () => {
    const editor = createEditor([grid([image()])], { singleBlock: false });
    caret(editor, [0, 0, 0]);
    handleGridKeyDown(editor, key('Backspace'));
    expect(outline(editor.children)).toEqual([[['<image>']]]);
  });
});

describe('clearing a column', () => {
  it.each([
    ['a Plone block', [image()], ['<image>']],
    ['text', [p('One'), p('Two')], ['One', 'Two']],
  ])('empties a column with %s, and undo restores it', (_, blocks, before) => {
    const editor = createEditor([grid([p('Other')], blocks as any)]);
    caret(editor, [0, 0, 0]);
    setTextColumn(editor, 'c1');
    expect(clearColumn(editor, [0, 1])).toBe(true);
    expect(outline(editor.children)).toEqual([[['Other'], ['']]]);
    expect(isUnsetColumn(editor, editor.children[0].children[1])).toBe(true);
    expect(editor.selection?.anchor.path.slice(0, 2)).toEqual([0, 1]);

    editor.tf.undo();
    expect(outline(editor.children)).toEqual([[['Other'], before]]);
  });

  it('goes back to choosing in a text column without text', () => {
    const editor = createEditor([grid([p('')], [p('')])]);
    caret(editor, [0, 0, 0]);
    setTextColumn(editor, 'c0');
    clearColumn(editor, [0, 0]);
    expect(isUnsetColumn(editor, editor.children[0].children[0])).toBe(true);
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
