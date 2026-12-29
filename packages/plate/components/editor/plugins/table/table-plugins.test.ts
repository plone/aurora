import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSlateEditor, KEYS, type TElement } from 'platejs';
import { createPlateEditor } from 'platejs/react';

import { I18nPlugin } from '../i18n';
import { BaseTableKit } from '../table-base-kit';
import { TableKit } from '../table-kit';
import { TableAlignPlugin } from './table-align';
import { TableCalcPlugin } from './table-calc-plugin';

const cell = (type: string, text: string, props = {}) => ({
  type,
  children: [{ type: 'p', children: [{ text }] }],
  ...props,
});

const table = (props = {}) => ({
  type: 'table',
  children: [
    { type: 'tr', children: [cell('th', 'Item'), cell('th', 'Hours')] },
    { type: 'tr', children: [cell('td', 'One'), cell('td', '2')] },
    { type: 'tr', children: [cell('td', 'Two'), cell('td', '3')] },
    {
      type: 'tr',
      footer: true,
      children: [cell('td', 'Total'), cell('td', '5', { calc: 'sum' })],
    },
  ],
  ...props,
});

describe('TableAlignPlugin', () => {
  const editorWith = (props: Record<string, unknown>) =>
    createSlateEditor({ plugins: [TableAlignPlugin], value: [table(props)] });

  it('keeps a centered table', () => {
    const editor = editorWith({ tableAlign: 'center' });
    editor.tf.normalize({ force: true });
    expect((editor.children[0] as TElement).tableAlign).toBe('center');
  });

  it('removes a value it does not know', () => {
    const editor = editorWith({ tableAlign: 'right' });
    editor.tf.normalize({ force: true });
    expect('tableAlign' in editor.children[0]).toBe(false);
  });
});

describe('TableCalcPlugin', () => {
  const total = (editor: { api: any }) => editor.api.string([0, 3, 1]);

  it('writes the result again when the column changes', () => {
    const editor = createPlateEditor({
      plugins: [TableCalcPlugin],
      value: [table()],
    });
    editor.tf.insertText('1', { at: { path: [0, 1, 1, 0, 0], offset: 1 } });
    expect(total(editor)).toBe('24');
  });

  it('keeps the cell and its paragraph, and a caret typing elsewhere', () => {
    const editor = createPlateEditor({
      plugins: [TableCalcPlugin],
      value: [table()],
      selection: {
        anchor: { path: [0, 1, 1, 0, 0], offset: 1 },
        focus: { path: [0, 1, 1, 0, 0], offset: 1 },
      },
    });
    const id = editor.api.node<TElement>([0, 3, 1, 0])![0].id;
    editor.tf.insertText('0');
    expect(total(editor)).toBe('23');
    expect(editor.api.node<TElement>([0, 3, 1, 0])![0].id).toBe(id);
    expect(editor.selection!.anchor).toEqual({
      path: [0, 1, 1, 0, 0],
      offset: 2,
    });
  });

  it('translates the note about skipped cells', () => {
    const editor = createPlateEditor({
      plugins: [
        TableCalcPlugin,
        I18nPlugin.configure({
          options: { t: (_key, options) => `${options?.count} ignorate` },
        }),
      ],
      value: [table()],
    });
    editor.tf.insertText('x', { at: { path: [0, 1, 1, 0, 0], offset: 1 } });
    expect(total(editor)).toBe('3 (1 ignorate)');
  });
});

describe('the content language of TableCalcPlugin', () => {
  const total = (editor: { api: any }) => editor.api.string([0, 3, 1]);
  const amounts = (first: string, second: string) => {
    const value = table();
    (value.children[1].children[1] as any).children[0].children[0].text = first;
    (value.children[2].children[1] as any).children[0].children[0].text =
      second;
    return [value];
  };
  const editorWith = (options: Record<string, unknown>, value: object[]) => {
    const editor = createPlateEditor({
      plugins: [TableCalcPlugin, I18nPlugin.configure({ options })],
      value: value as any,
    });
    editor.tf.normalize({ force: true });
    return editor;
  };

  it('reads and writes the numbers of German content', () => {
    const editor = editorWith(
      { contentLanguage: 'de', language: 'en' },
      amounts('1.200', '0,5'),
    );
    expect(total(editor)).toBe('1.200,5');
  });

  it('reads and writes the numbers of English content', () => {
    const editor = editorWith(
      { contentLanguage: 'en', language: 'de' },
      amounts('1,200', '1,234.56'),
    );
    expect(total(editor)).toBe('2,434.56');
  });

  it('asks the note about skipped cells in the content language', () => {
    const editor = editorWith(
      {
        contentLanguage: 'de',
        language: 'en',
        t: (_key: string, options: any) => `${options.count} in ${options.lng}`,
      },
      amounts('2', 'x'),
    );
    expect(total(editor)).toBe('2 (1 in de)');
  });

  it('is English without one, whatever the language of the interface', () => {
    const editor = editorWith({ language: 'de' }, amounts('1,200', 'x'));
    expect(total(editor)).toBe('1,200 (1 skipped)');
  });

  it('takes an empty one as none: a stored result that cannot be read is kept', () => {
    const stored = () => {
      const value = amounts('1.200,00', '300,00');
      (value[0].children[3].children[1] as any).children[0].children[0].text =
        '1.500,00';
      return value;
    };
    expect(total(editorWith({ contentLanguage: '' }, stored()))).toBe(
      '1.500,00',
    );
    expect(total(editorWith({}, stored()))).toBe('1.500,00');
    expect(total(editorWith({ contentLanguage: 'en' }, stored()))).toBe('');
  });

  it('follows a change of the content language', () => {
    const editor = editorWith({ contentLanguage: 'de' }, amounts('1.200', '1'));
    expect(total(editor)).toBe('1.201');
    editor.setOption(I18nPlugin, 'contentLanguage', 'en');
    editor.tf.normalize({ force: true });
    expect(total(editor)).toBe('2.200');
  });
});

describe('TableCalcPlugin without a content language', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const edit = (value: object[], options: Record<string, unknown> = {}) => {
    const editor = createPlateEditor({
      plugins: [TableCalcPlugin, I18nPlugin.configure({ options })],
      value: value as any,
    });
    editor.tf.normalize({ force: true });
    editor.tf.insertText('1', { at: { path: [0, 1, 1, 0, 0], offset: 1 } });
    editor.tf.insertText('1', { at: { path: [0, 2, 1, 0, 0], offset: 1 } });
  };

  it('warns once for an editor, in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    edit([table(), table()]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('`contentLanguage`');
  });

  it('does not warn with one, without a calculation, or in a test', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    edit([table()]);
    vi.stubEnv('NODE_ENV', 'development');
    edit([table()], { contentLanguage: 'de' });
    const plain = table();
    delete (plain.children[3].children[1] as { calc?: string }).calc;
    edit([plain]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('the table kits', () => {
  const keys = (kit: { key: string }[]) => kit.map(({ key }) => key);

  it('render the stored width and alignment in the editor and the view', () => {
    for (const kit of [TableKit, BaseTableKit]) {
      expect(keys(kit)).toEqual(
        expect.arrayContaining(['tableCustomWidth', 'tableAlign']),
      );
    }
  });

  it('ignore a stored table indent', () => {
    const editors = [
      createPlateEditor({ plugins: TableKit }),
      createSlateEditor({ plugins: BaseTableKit }),
    ];
    for (const editor of editors) {
      expect(
        editor.getOptions({ key: KEYS.table } as any).disableMarginLeft,
      ).toBe(true);
    }
  });
});
