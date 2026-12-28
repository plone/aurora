import { startTransition, StrictMode, type ReactNode } from 'react';
import { act, render } from '@testing-library/react';
import { createFormStore, FormProvider } from '@plone/helpers';
import { NodeApi, type TElement } from 'platejs';
import {
  createPlateEditor,
  createPlatePlugin,
  Plate,
  PlateContent,
  type TPlateEditor,
} from 'platejs/react';
import { describe, expect, it } from 'vitest';

import { BlockEditorKit } from '../block-editor-kit';
import { useMetadataTextBinding } from './metadata-text-binding';
import { TITLE_BLOCK_TYPE, TitleBlock } from './title';

const block = (text: string, type = 'p', props = {}): TElement => ({
  type,
  id: `${type}-${text}`,
  children: [{ text }],
  ...props,
});

const title = (text: string) => block(text, TITLE_BLOCK_TYPE);

// Without the toolbar of a selection, which needs more of the app around it.
const titlePlugins = [
  ...BlockEditorKit.filter(({ key }) => key !== 'floating-toolbar'),
  TitleBlock,
];

type Values = { title?: string; description?: string };

/** The editor, rendered inside a form with these values. */
const renderInForm = (
  value: TElement[],
  values: Values,
  {
    plugins = titlePlugins,
    Wrapper = ({ children }: { children: ReactNode }) => children,
  } = {},
) => {
  // Normalized from the start, as `PlateEditor` does.
  const editor = createPlateEditor({
    plugins,
    value,
    shouldNormalizeEditor: true,
  });
  const form = createFormStore<Values>({ initialValues: values });
  render(
    <Wrapper>
      <FormProvider form={form}>
        <Plate editor={editor}>
          <PlateContent />
        </Plate>
      </FormProvider>
    </Wrapper>,
  );

  return { editor, form };
};

type Editor = ReturnType<typeof renderInForm>['editor'];

/** The type and the text of each top-level block. */
const getBlocks = (editor: Editor) =>
  editor.children.map((node) => [node.type, NodeApi.string(node)]);

/** Makes a change and waits for it to be rendered: Slate reports it later. */
const change = (makeChange: () => void) => act(async () => makeChange());

const type = async (editor: Editor, text: string) => {
  for (const character of text) {
    await change(() => editor.tf.insertText(character));
  }
};

const setCaret = (editor: Editor, index: number, offset = 0) =>
  change(() => editor.tf.select({ path: [index, 0], offset }));

describe('binding of the title block and the title field', () => {
  it('writes the field into the block when the editor opens', () => {
    const { editor, form } = renderInForm([title('Old'), block('Body')], {
      title: 'New',
    });

    expect(getBlocks(editor)[0]).toEqual(['title', 'New']);
    expect(form.getValues().title).toBe('New');
  });

  // React runs the effects twice, without a new render in between.
  it('writes the field into the block when the editor opens in StrictMode', () => {
    const { editor, form } = renderInForm(
      [title('Old'), block('Body')],
      { title: 'New' },
      { Wrapper: StrictMode },
    );

    expect(getBlocks(editor)[0]).toEqual(['title', 'New']);
    expect(form.getValues().title).toBe('New');
  });

  it('leaves the block as it is when the text is the same', () => {
    const children = [{ text: 'About ' }, { text: 'Plone', bold: true }];
    const { editor } = renderInForm([{ type: 'title', children }], {
      title: 'About Plone',
    });

    expect(editor.children[0].children).toEqual(children);
  });

  it('writes what is typed in the block into the field', async () => {
    const { editor, form } = renderInForm([title('Pri'), block('Body')], {
      title: 'Pri',
    });
    await setCaret(editor, 0, 3);
    await type(editor, 'cing');

    expect(form.getValues().title).toBe('Pricing');
    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing']);
  });

  it('keeps a character typed while the one before reaches the field', async () => {
    const { editor, form } = renderInForm([title(''), block('Body')], {
      title: '',
    });
    await setCaret(editor, 0);
    let isTyped = false;
    form.store.sub(form.fieldAtom('title'), () => {
      if (isTyped) return;
      isTyped = true;
      editor.tf.insertText('b');
    });
    await type(editor, 'a');

    expect(getBlocks(editor)[0]).toEqual(['title', 'ab']);
    expect(form.getValues().title).toBe('ab');
  });

  it('keeps a change of the field that is not rendered yet', async () => {
    const { editor, form } = renderInForm([title('Old'), block('Body')], {
      title: 'Old',
    });
    await setCaret(editor, 0, 3);
    await change(() => {
      startTransition(() => form.setFieldValue('title', 'New'));
      editor.tf.insertText('!');
    });

    expect(getBlocks(editor)[0]).toEqual(['title', 'New']);
    expect(form.getValues().title).toBe('New');
  });

  it('writes a later change of the field into the block', async () => {
    const { editor, form } = renderInForm([title('Old'), block('Body')], {
      title: 'Old',
    });
    await setCaret(editor, 0, 3);
    await type(editor, '!');
    await change(() => form.setFieldValue('title', 'Newer'));
    expect(getBlocks(editor)[0]).toEqual(['title', 'Newer']);
    expect(form.getValues().title).toBe('Newer');

    // The caret stays in the title.
    await type(editor, '?');
    expect(getBlocks(editor)).toEqual([
      ['title', 'Newer?'],
      ['p', 'Body'],
    ]);

    // Undo goes back over the change of the field too.
    await change(() => editor.tf.undo());
    await change(() => editor.tf.undo());
    expect(getBlocks(editor)[0]).toEqual(['title', 'Old!']);
    expect(form.getValues().title).toBe('Old!');
  });

  it('leaves the caret in the text when the field changes', async () => {
    const { editor, form } = renderInForm([title('Old'), block('Body')], {
      title: 'Old',
    });
    await setCaret(editor, 1, 4);
    await change(() => form.setFieldValue('title', 'New'));
    await type(editor, '!');

    expect(getBlocks(editor)).toEqual([
      ['title', 'New'],
      ['p', 'Body!'],
    ]);
  });

  it('does not undo what the field wrote when the editor opened', async () => {
    const { editor, form } = renderInForm([title('Old'), block('Body')], {
      title: 'New',
    });
    await change(() => editor.tf.undo());

    expect(getBlocks(editor)[0]).toEqual(['title', 'New']);
    expect(form.getValues().title).toBe('New');
  });

  it('keeps the field when the block is removed, and the block when it is undone', async () => {
    const { editor, form } = renderInForm([title('Pricing'), block('Body')], {
      title: 'Pricing',
    });
    await change(() => editor.tf.removeNodes({ at: [0] }));
    expect(form.getValues().title).toBe('Pricing');

    await change(() => editor.tf.undo());
    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing']);
    expect(form.getValues().title).toBe('Pricing');
  });

  it('takes the title from a line that becomes the title block', async () => {
    const { editor, form } = renderInForm([block('Pricing'), block('Body')], {
      title: 'Stored',
    });
    await setCaret(editor, 0);
    await type(editor, '# ');

    expect(getBlocks(editor)[0]).toEqual(['title', 'Pricing']);
    expect(form.getValues().title).toBe('Pricing');
  });
});

// https://github.com/plone/aurora/issues/650
describe('undo of a deletion from the title into the block below', () => {
  it.each([
    ['a paragraph', block('Body text')],
    ['a heading', block('Body text', 'h2')],
    ['a list', block('Body text', 'p', { listStyleType: 'disc', indent: 1 })],
  ])('restores the title and %s', async (_, below) => {
    const { editor, form } = renderInForm([title('Pricing'), below], {
      title: 'Pricing',
    });
    const before = structuredClone(editor.children);
    await change(() => {
      editor.tf.select({
        anchor: { path: [0, 0], offset: 3 },
        focus: { path: [1, 0], offset: 4 },
      });
    });
    await change(() => editor.tf.deleteFragment());
    expect(getBlocks(editor)[0]).toEqual(['title', 'Pri text']);
    expect(form.getValues().title).toBe('Pri text');

    await change(() => editor.tf.undo());
    expect(editor.children).toEqual(before);
    expect(form.getValues().title).toBe('Pricing');

    await change(() => editor.tf.redo());
    expect(getBlocks(editor)[0]).toEqual(['title', 'Pri text']);
    expect(form.getValues().title).toBe('Pri text');
  });
});

describe('binding of another field', () => {
  function DescriptionSync() {
    useMetadataTextBinding({
      field: 'description',
      getState: (editor) => ({ value: NodeApi.string(editor.children[0]) }),
      writeToEditor: (editor: TPlateEditor, value) => {
        editor.tf.insertText(value, { at: [0] });
      },
    });

    return null;
  }

  const plugins = [
    createPlatePlugin({
      key: 'description',
      render: { afterEditable: DescriptionSync },
    }),
  ];

  it('syncs in both directions', async () => {
    const { editor, form } = renderInForm(
      [block('Old')],
      { description: 'New' },
      { plugins },
    );
    expect(NodeApi.string(editor.children[0])).toBe('New');

    await change(() =>
      editor.tf.insertText('!', { at: { path: [0, 0], offset: 3 } }),
    );
    expect(form.getValues()).toEqual({ description: 'New!' });
  });

  it('does nothing outside a form', () => {
    const editor = createPlateEditor({ plugins, value: [block('Old')] });
    render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );

    expect(NodeApi.string(editor.children[0])).toBe('Old');
  });
});
