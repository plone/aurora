import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import {
  BlockPlaceholderPlugin,
  Plate,
  PlateContent,
  createPlateEditor,
} from 'platejs/react';

import { BasicBlocksKit } from './basic-blocks-kit';
import { BlockPlaceholderKit } from './block-placeholder-kit';
import { I18nPlugin, type TranslateFunction } from './i18n';

const italian: TranslateFunction = (key, options) =>
  key === 'plate.accordion.textPlaceholder'
    ? 'Scrivi del testo'
    : (options?.defaultValue ?? key);

/** An editor whose second, empty line shows the placeholder. */
const renderEditor = () => {
  const editor = createPlateEditor({
    plugins: [I18nPlugin, ...BasicBlocksKit, ...BlockPlaceholderKit],
    value: [
      { type: 'p', children: [{ text: 'First' }] },
      { type: 'p', children: [{ text: '' }] },
    ],
  });
  const { container } = render(
    <Plate editor={editor}>
      <PlateContent />
    </Plate>,
  );
  const show = (placeholder: string) =>
    act(async () => {
      editor.setOption(BlockPlaceholderPlugin, '_target' as any, {
        node: editor.children[1],
        placeholder,
      });
    });
  const shown = () =>
    [...container.querySelectorAll('[placeholder]')].map((element) =>
      element.getAttribute('placeholder'),
    );
  return { editor, show, shown };
};

describe('block placeholder', () => {
  it('is translated, and follows the language', async () => {
    const { editor, show, shown } = renderEditor();
    await show('Type text, or / to insert a block');
    expect(shown()).toEqual(['Type text, or / to insert a block']);

    await act(async () => editor.setOption(I18nPlugin, 't', italian));
    expect(shown()).toEqual(['Scrivi del testo']);
  });

  it("keeps an add-on's own text", async () => {
    const { editor, show, shown } = renderEditor();
    await act(async () => editor.setOption(I18nPlugin, 't', italian));
    await show('Write here');
    expect(shown()).toEqual(['Write here']);
  });
});
