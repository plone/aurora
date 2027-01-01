import { act, render } from '@testing-library/react';
import config from '@plone/registry';
import { createSlateEditor, type Value } from 'platejs';
import { createPlateEditor, Plate, PlateContent } from 'platejs/react';
import { PlateStatic } from 'platejs/static';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BaseStyleFieldsKit } from './style-fields-base-kit';
import { StyleFieldsKit } from './style-fields-kit';

const blocks = config.blocks as unknown as Record<string, unknown>;
const initial = {
  themes: blocks.themes,
  plateBlocksConfig: blocks.plateBlocksConfig,
};

const colors = (color: string) => ({
  '--theme-color': color,
  '--theme-foreground-color': 'black',
});

beforeEach(() => {
  blocks.plateBlocksConfig = { p: { category: 'text' } };
  blocks.themes = [
    { name: 'default', label: 'Default', style: {} },
    { name: 'grey', label: 'Grey', style: colors('grey') },
    { name: 'silver', label: 'Silver', style: colors('grey') },
    { name: 'sand', label: 'Sand', style: colors('tan') },
  ];
});

afterEach(() => {
  Object.assign(blocks, initial);
});

const p = (text: string, theme?: string) => ({
  type: 'p',
  ...(theme ? { theme } : {}),
  children: [{ text }],
});

/** The marks of each block, by its text. */
const marksOf = (container: HTMLElement) =>
  Array.from(
    container.querySelectorAll<HTMLElement>('[data-slate-node="element"]'),
    ({ textContent, dataset }) =>
      `${textContent?.trim()}: ${dataset.themePrevious} ${dataset.themeNext}`,
  );

describe('the published page', () => {
  const renderStatic = (value: unknown[]) =>
    marksOf(
      render(
        <PlateStatic
          editor={createSlateEditor({
            plugins: BaseStyleFieldsKit,
            value: value as Value,
          })}
        />,
      ).container,
    );

  it('marks where the theme changes', () => {
    expect(
      renderStatic([
        p('one'),
        p('two', 'grey'),
        p('three', 'grey'),
        p('four', 'sand'),
        p('five'),
      ]),
    ).toEqual([
      'one: same different',
      'two: different same',
      'three: same different',
      'four: different different',
      'five: different same',
    ]);
  });

  it('compares the first and the last block with the page', () => {
    expect(renderStatic([p('one', 'grey')])).toEqual([
      'one: different different',
    ]);
    expect(renderStatic([p('one')])).toEqual(['one: same same']);
  });

  it('compares the names, and takes an unknown theme for none', () => {
    expect(
      renderStatic([p('one', 'grey'), p('two', 'silver'), p('three', 'gone')]),
    ).toEqual([
      'one: different different',
      'two: different different',
      'three: different same',
    ]);
  });

  it("doesn't mark a nested block", () => {
    expect(
      renderStatic([{ type: 'quote', children: [p('nested', 'grey')] }]),
    ).toEqual(['nested: same same', 'nested: undefined undefined']);
  });
});

describe('the editor', () => {
  it('keeps the marks of the neighbours up to date', async () => {
    const editor = createPlateEditor({
      plugins: StyleFieldsKit,
      value: [
        p('one'),
        p('two', 'grey'),
        p('three', 'grey'),
        p('four', 'grey'),
      ] as Value,
    });
    const { container } = render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );
    const start = [
      'one: same different',
      'two: different same',
      'three: same same',
      'four: same different',
    ];
    expect(marksOf(container)).toEqual(start);

    await act(async () =>
      editor.tf.setNodes({ theme: 'sand' } as object, { at: [2] }),
    );
    expect(marksOf(container)).toEqual([
      'one: same different',
      'two: different different',
      'three: different different',
      'four: different different',
    ]);

    await act(async () => editor.tf.undo());
    expect(marksOf(container)).toEqual(start);

    await act(async () => editor.tf.insertNodes(p('new'), { at: [2] }));
    expect(marksOf(container)).toEqual([
      'one: same different',
      'two: different different',
      'new: different different',
      'three: different same',
      'four: same different',
    ]);

    await act(async () => editor.tf.removeNodes({ at: [2] }));
    expect(marksOf(container)).toEqual(start);

    await act(async () => editor.tf.moveNodes({ at: [0], to: [3] }));
    expect(marksOf(container)).toEqual([
      'two: different same',
      'three: same same',
      'four: same different',
      'one: different same',
    ]);
  });
});
