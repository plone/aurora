import { toggleCodeBlock } from '@platejs/code-block';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import { toggleList } from '@platejs/list';
import { KEYS, NodeApi, type TElement } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { describe, expect, it, vi } from 'vitest';

import { turnIntoItems } from '../../ui/turn-into-toolbar-button';
import { BlockEditorKit } from '../block-editor-kit';
import { insertBlock, setBlockType } from '../transforms';
import { handleAccordionKeyDown } from './accordion/accordion-editor-plugin';
import { createAccordion } from './accordion/transforms';
import { handleGridKeyDown } from './grid/grid-editor-plugin';
import { createGrid } from './grid/transforms';
import { LinkKit } from './link-kit';
import { insertPloneImageBlocks } from './plone-image-upload';
import { BaseTitleBlockPlugin, TITLE_BLOCK_TYPE, TitleBlock } from './title';

vi.mock('../../../hooks/use-upload-file', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  uploadFileToPlone: () => Promise.resolve({ url: '/image.png' }),
}));

const title = (text: string) => ({
  type: TITLE_BLOCK_TYPE,
  id: 'title',
  children: [{ text }],
});

const block = (text: string, type = 'p') => ({
  type,
  id: `${type}-${text}`,
  children: [{ text }],
});

const link = (text: string) => ({
  type: 'a',
  url: 'https://plone.org',
  children: [{ text }],
});

const createEditor = (value: TElement[]) =>
  createPlateEditor({
    plugins: [...BlockEditorKit, ...LinkKit, TitleBlock],
    value,
  });

type Editor = ReturnType<typeof createEditor>;

const setCaret = (editor: Editor, index: number, offset = 0) =>
  editor.tf.select({ path: [index, 0], offset });

const type = (editor: Editor, text: string) => {
  for (const character of text) editor.tf.insertText(character);
};

/** The first top-level block, copied: the editor adds a default width to it. */
const copyTitle = (editor: Editor) => structuredClone(editor.children[0]);

/** The type and the text of each top-level block. */
const getBlocks = (editor: Editor) =>
  editor.children.map((node) => [node.type, NodeApi.string(node)]);

describe('title block plugin', () => {
  it('exposes the expected title block type key', () => {
    expect(TITLE_BLOCK_TYPE).toBe('title');
    expect(BaseTitleBlockPlugin.key).toBe(TITLE_BLOCK_TYPE);
  });
});

describe('deleting next to the title', () => {
  it('does nothing with Backspace at the start of the title', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    const before = copyTitle(editor);
    setCaret(editor, 0);
    editor.tf.deleteBackward('character');

    expect(editor.children[0]).toEqual(before);
    expect(getBlocks(editor)[1]).toEqual(['p', 'Body']);
  });

  it('does nothing with Backspace in an empty title', () => {
    const editor = createEditor([title(''), block('Body')]);
    const before = copyTitle(editor);
    setCaret(editor, 0);
    editor.tf.deleteBackward('character');

    expect(editor.children[0]).toEqual(before);
  });

  it('does not merge the title into the block above', () => {
    const editor = createEditor([
      block('Above'),
      title('Pricing'),
      block('Body'),
    ]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'Above'],
      ['title', 'Pricing'],
    ]);
  });

  it('does not merge the title into the block above with Delete', () => {
    const editor = createEditor([
      block('Above'),
      title('Pricing'),
      block('Body'),
    ]);
    setCaret(editor, 0, 5);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'Above'],
      ['title', 'Pricing'],
    ]);
  });

  it('still removes an empty line above the title with Delete', () => {
    const editor = createEditor([block(''), title('Pricing'), block('Body')]);
    setCaret(editor, 0);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)).toEqual([
      ['title', 'Pricing'],
      ['p', 'Body'],
    ]);
  });

  it('removes an empty line below an empty title', () => {
    const editor = createEditor([title(''), block(''), block('Body')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor)).toEqual([
      ['title', ''],
      ['p', 'Body'],
    ]);
  });

  it('still removes an empty line above the title with Backspace', () => {
    const editor = createEditor([block(''), title('Pricing'), block('Body')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor)).toEqual([
      ['title', 'Pricing'],
      ['p', 'Body'],
    ]);
  });

  it.each([
    ['list item', { ...block(''), indent: 1, listStyleType: KEYS.ul }],
    ['toggle', block('', KEYS.toggle)],
    ['callout', block('', KEYS.callout)],
  ])('removes an empty %s above the title', (_name, above) => {
    for (const key of ['Backspace', 'Delete']) {
      const editor = createEditor([above, title('Pricing'), block('Body')]);
      setCaret(editor, key === 'Backspace' ? 1 : 0);
      if (key === 'Backspace') editor.tf.deleteBackward('character');
      else editor.tf.deleteForward('character');

      expect(getBlocks(editor)).toEqual([
        ['title', 'Pricing'],
        ['p', 'Body'],
      ]);
      expect(editor.selection?.anchor).toEqual({ path: [0, 0], offset: 0 });
    }
  });

  it('still deletes an empty line inside a quote above the title', () => {
    const editor = createEditor([
      {
        type: KEYS.blockquote,
        id: 'quote',
        children: [block('One'), block(''), block('')],
      },
      title('Pricing'),
    ]);
    editor.tf.select({ path: [0, 1, 0], offset: 0 });
    editor.tf.deleteForward('character');

    expect(editor.children[0]?.children).toHaveLength(2);
    expect(getBlocks(editor)[1]).toEqual(['title', 'Pricing']);
  });

  it('still deletes a mention at the start of the title', () => {
    const editor = createEditor([
      block('Above'),
      {
        ...title(''),
        children: [
          { text: '' },
          { type: KEYS.mention, value: 'Ada', children: [{ text: '' }] },
          { text: ' Pricing' },
        ],
      },
    ]);
    editor.tf.select({ path: [1, 2], offset: 0 });
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'Above'],
      ['title', ' Pricing'],
    ]);
    expect(editor.api.some({ at: [], match: { type: KEYS.mention } })).toBe(
      false,
    );
  });

  it('keeps the theme and the alignment of the title with Backspace', () => {
    const editor = createEditor([
      { ...title('Pricing'), theme: 'grey', align: 'center' },
      block('Body'),
    ]);
    const before = copyTitle(editor);
    setCaret(editor, 0);
    editor.tf.deleteBackward('character');

    expect(editor.children[0]).toEqual(before);
  });

  it('does not merge the title into a block above that ends with a link', () => {
    const editor = createEditor([
      {
        ...block(''),
        children: [{ text: 'See ' }, link('Plone'), { text: '' }],
      },
      title('Pricing'),
    ]);
    // Inside the link, at its end.
    editor.tf.select({ path: [0, 1, 0], offset: 5 });
    editor.tf.deleteForward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'See Plone'],
      ['title', 'Pricing'],
    ]);
  });

  it('does not merge a title that starts with a link into the block above', () => {
    const editor = createEditor([
      block('Above'),
      { ...title(''), children: [{ text: '' }, link('Plone'), { text: '' }] },
    ]);
    // Inside the link, at its start.
    editor.tf.select({ path: [1, 1, 0], offset: 0 });
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'Above'],
      ['title', 'Plone'],
    ]);
  });

  it('does not merge the title into an empty column above', () => {
    const editor = createEditor([createGrid(), title('Pricing')]);
    const end = editor.api.end([0])!;
    editor.tf.select(end);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)[1]).toEqual(['title', 'Pricing']);
  });

  it.each([
    ['a divider', { type: KEYS.hr, id: 'hr', children: [{ text: '' }] }],
    ['an empty grid', createGrid()],
  ])('keeps %s above the title with Backspace', (_name, above) => {
    const editor = createEditor([above, title('Pricing'), block('Body')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor)).toEqual([
      [above.type, ''],
      ['title', 'Pricing'],
      ['p', 'Body'],
    ]);
  });

  it('keeps a divider below a title with text with Delete', () => {
    const divider = { type: KEYS.hr, id: 'hr', children: [{ text: '' }] };
    const editor = createEditor([title('Pricing'), divider, block('Body')]);
    setCaret(editor, 0, 7);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)).toEqual([
      ['title', 'Pricing'],
      [KEYS.hr, ''],
      ['p', 'Body'],
    ]);
  });

  it('puts the caret in the title when the empty line above it goes', () => {
    const editor = createEditor([block('Above'), block(''), title('Pricing')]);
    setCaret(editor, 1);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['p', 'Above'],
      ['title', 'Pricing'],
    ]);
    expect(editor.selection?.anchor).toEqual({ path: [1, 0], offset: 0 });
  });

  it('keeps an empty title with Delete above a divider', () => {
    const divider = { type: KEYS.hr, id: 'hr', children: [{ text: '' }] };
    const editor = createEditor([title(''), divider, block('Body')]);
    setCaret(editor, 0);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)).toEqual([
      ['title', ''],
      ['p', 'Body'],
    ]);
  });

  // These blocks handle the keys before the editor's transforms.
  it.each([
    ['a grid', createGrid, handleGridKeyDown],
    ['an accordion', createAccordion, handleAccordionKeyDown],
  ])('keeps an empty title next to %s', (_name, create, handleKeyDown) => {
    const press = (editor: Editor, key: string) =>
      handleKeyDown(editor, new KeyboardEvent('keydown', { key }));
    const above = createEditor([title(''), create(), block('Body')]);
    setCaret(above, 0);
    expect(press(above, 'Delete')).toBe(true);
    const below = createEditor([create(), title(''), block('Body')]);
    setCaret(below, 1);
    expect(press(below, 'Backspace')).toBe(true);

    expect(getBlocks(above)[0]).toEqual(['title', '']);
    expect(getBlocks(below)[1]).toEqual(['title', '']);
  });

  it('keeps an empty title when the block below is merged into it', () => {
    const editor = createEditor([title(''), block('Body')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor)[0]).toEqual(['title', 'Body']);
  });

  it('keeps an empty title with Delete in it', () => {
    const editor = createEditor([title(''), block('Body')]);
    setCaret(editor, 0);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)[0]).toEqual(['title', 'Body']);
  });

  it('still deletes characters inside the title', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    setCaret(editor, 0, 7);
    editor.tf.deleteBackward('character');
    setCaret(editor, 0);
    editor.tf.deleteForward('character');

    expect(getBlocks(editor)[0]).toEqual(['title', 'ricin']);
  });

  it('still merges the line below into a title with text', () => {
    const editor = createEditor([title('Pricing'), block(' page')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing page']);
  });

  it('still resets a heading below the title', () => {
    const editor = createEditor([title('Pricing'), block('Plans', 'h2')]);
    setCaret(editor, 1);
    editor.tf.deleteBackward('character');

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['title', 'Pricing'],
      ['p', 'Plans'],
    ]);
  });
});

describe('changing the type of the title', () => {
  it.each(turnIntoItems.map(({ value }) => value))(
    'keeps the title when it is turned into %s',
    (value) => {
      const editor = createEditor([title('Pricing'), block('Body')]);
      const before = copyTitle(editor);
      setCaret(editor, 0);
      setBlockType(editor, value);

      expect(editor.children[0]).toEqual(before);
      expect(getBlocks(editor)[1]).toEqual(['p', 'Body']);
    },
  );

  it.each(turnIntoItems.map(({ value }) => value))(
    'keeps the title when it is selected with a block turned into %s',
    (value) => {
      const editor = createEditor([title('Pricing'), block('Body')]);
      const before = copyTitle(editor);
      editor.tf.select({
        anchor: { path: [0, 0], offset: 0 },
        focus: { path: [1, 0], offset: 4 },
      });
      setBlockType(editor, value);

      expect(editor.children[0]).toEqual(before);
      // Code and columns are left out: they work once per selected block, so
      // two blocks are turned and turned back, with or without a title.
      expect(NodeApi.string(editor.children[1]!)).toBe('Body');
      expect(editor.children[1]?.type).not.toBe('code_line');
    },
  );

  it('turns the other selected blocks', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    editor.tf.select({
      anchor: { path: [0, 0], offset: 0 },
      focus: { path: [1, 0], offset: 4 },
    });
    setBlockType(editor, KEYS.h2);

    expect(getBlocks(editor).slice(0, 2)).toEqual([
      ['title', 'Pricing'],
      ['h2', 'Body'],
    ]);
  });

  it.each([
    ['above and below the title', 2, ['code_block', 'title', 'code_block']],
    ['above the title', 1, ['code_block', 'title', 'p']],
  ])('makes code blocks of the blocks %s', (_name, last, types) => {
    const editor = createEditor([
      block('Above'),
      title('Pricing'),
      block('Body'),
    ]);
    editor.tf.select({
      anchor: editor.api.start([0])!,
      focus: editor.api.end([last])!,
    });
    toggleCodeBlock(editor);

    expect(getBlocks(editor).slice(0, 3)).toEqual([
      [types[0], 'Above'],
      [types[1], 'Pricing'],
      [types[2], 'Body'],
    ]);
  });

  it('makes one code block of all the blocks on each side of the title', () => {
    const editor = createEditor([
      block('A'),
      block('B'),
      title('Pricing'),
      block('C'),
      block('D'),
    ]);
    editor.tf.select({
      anchor: editor.api.start([0])!,
      focus: editor.api.end([4])!,
    });
    toggleCodeBlock(editor);

    expect(getBlocks(editor).slice(0, 3)).toEqual([
      ['code_block', 'AB'],
      ['title', 'Pricing'],
      ['code_block', 'CD'],
    ]);
  });

  it('quotes only the selected block below the title', () => {
    const editor = createEditor([title('Pricing'), block('A'), block('B')]);
    setCaret(editor, 2);
    editor.tf.toggleBlock(KEYS.blockquote, { wrap: true });

    expect(getBlocks(editor).slice(0, 3)).toEqual([
      ['title', 'Pricing'],
      ['p', 'A'],
      ['blockquote', 'B'],
    ]);
  });

  it('still makes a link of a part of the title', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    editor.tf.wrapNodes(
      { type: 'a', url: 'https://plone.org', children: [] },
      {
        at: {
          anchor: { path: [0, 0], offset: 0 },
          focus: { path: [0, 0], offset: 5 },
        },
        split: true,
      },
    );

    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing']);
    expect(editor.children[0]?.children).toContainEqual(
      expect.objectContaining({ type: 'a', children: [{ text: 'Prici' }] }),
    );
  });

  it('quotes the blocks above and below the title', () => {
    const editor = createEditor([
      block('Above'),
      title('Pricing'),
      block('Body'),
    ]);
    editor.tf.select(editor.api.range([])!);
    editor.tf.toggleBlock(KEYS.blockquote, { wrap: true });

    expect(getBlocks(editor).slice(0, 3)).toEqual([
      ['blockquote', 'Above'],
      ['title', 'Pricing'],
      ['blockquote', 'Body'],
    ]);
  });

  it.each([
    ['', 0],
    ['Pricing', 7],
    ['Pricing', 3],
  ])('inserts a code block below the title "%s" at %i', (text, offset) => {
    const editor = createEditor([title(text), block('Body')]);
    setCaret(editor, 0, offset);
    insertBlock(editor, KEYS.codeBlock);
    editor.tf.insertText('x');

    expect(getBlocks(editor)).toEqual([
      ['title', text],
      ['code_block', 'x'],
      ['p', 'Body'],
    ]);
    expect(editor.children[1]?.children).toMatchObject([{ type: 'code_line' }]);
  });

  it('inserts a single line below the title', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    setCaret(editor, 0, 7);
    insertBlock(editor, KEYS.p);

    expect(getBlocks(editor)).toEqual([
      ['title', 'Pricing'],
      ['p', ''],
      ['p', 'Body'],
    ]);
  });

  it('puts a pasted image below an empty title', async () => {
    const editor = createEditor([title(''), block('Body')]);
    setCaret(editor, 0);
    await insertPloneImageBlocks(editor, [new File([], 'image.png')]);

    expect(getBlocks(editor).map(([name]) => name)).toEqual([
      'title',
      PLONE_BLOCK_TYPE,
      'p',
    ]);
  });

  it.each([KEYS.h2, KEYS.table, KEYS.blockquote, KEYS.img, KEYS.ul])(
    'keeps an empty title when %s is inserted from it',
    (value) => {
      const editor = createEditor([title(''), block('Body')]);
      const before = copyTitle(editor);
      setCaret(editor, 0);
      insertBlock(editor, value);

      expect(editor.children[0]).toEqual(before);
      expect(editor.children).toHaveLength(3);
    },
  );

  it('keeps the title with the list buttons and shortcuts', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    const before = copyTitle(editor);
    setCaret(editor, 0);
    toggleList(editor, { listStyleType: KEYS.ul });

    expect(editor.children[0]).toEqual(before);
  });

  it('keeps the title with the heading shortcuts', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    const before = copyTitle(editor);
    setCaret(editor, 0);
    editor.tf.toggleBlock(KEYS.h2);

    expect(editor.children[0]).toEqual(before);
  });

  it('still sets the other properties of the title', () => {
    const editor = createEditor([title('Pricing'), block('Body')]);
    const before = copyTitle(editor);
    editor.tf.setNodes({ theme: 'grey' }, { at: [0] });

    expect(editor.children[0]).toEqual({ ...before, theme: 'grey' });
  });

  it('can undo the change of a paragraph into the title', () => {
    const editor = createEditor([block('Pricing'), block('Body')]);
    editor.tf.setNodes({ type: TITLE_BLOCK_TYPE }, { at: [0] });
    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing']);
    editor.tf.undo();

    expect(getBlocks(editor)[0]).toEqual(['p', 'Pricing']);
  });
});

describe('markdown shortcuts in the title', () => {
  it.each(['1. ', '- ', '* ', '[] ', '> ', '## ', '```', '---'])(
    'leaves %j as text',
    (shortcut) => {
      const editor = createEditor([title('Pricing'), block('Body')]);
      setCaret(editor, 0);
      type(editor, shortcut);

      const [first, second] = getBlocks(editor);
      expect(first?.[0]).toBe('title');
      // Autoformat turns "--" into a dash.
      expect(first?.[1]).toBe(`${shortcut === '---' ? '—-' : shortcut}Pricing`);
      expect(second).toEqual(['p', 'Body']);
    },
  );

  it('still formats text', () => {
    const editor = createEditor([title(''), block('Body')]);
    setCaret(editor, 0);
    type(editor, '**new**');

    expect(editor.children[0]?.children).toContainEqual({
      text: 'new',
      bold: true,
    });
  });

  it('still makes blocks of the lines below', () => {
    const editor = createEditor([title('Pricing'), block('')]);
    setCaret(editor, 1);
    type(editor, '## Plans');

    expect(getBlocks(editor)[1]).toEqual(['h2', 'Plans']);
  });
});
