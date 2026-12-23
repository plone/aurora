import config from '@plone/registry';
import type { StyleDefinition } from '@plone/types';
import { createSlateEditor, createSlatePlugin, type Value } from 'platejs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BaseAccordionKit } from './accordion/accordion-base-kit';
import { BaseBasicBlocksKit } from './basic-blocks-base-kit';
import {
  getBlockThemes,
  isLayoutOrAppearanceField,
  offersBlockTheme,
  withBlockThemeDefinitions,
  withoutLayoutAndAppearance,
  withoutThemeField,
  withThemeField,
} from './block-themes';
import { getBlockConfig } from './containers/block-config';
import { BaseGridColumnPlugin, BaseGridPlugin } from './grid/grid-plugin';
import {
  BaseStyleFieldsPlugin,
  getElementStyleFields,
  resetStyleFieldOnEditor,
  setStyleFieldOnEditor,
} from './style-fields-plugin';

/*
 * Block themes come from `config.blocks.themes`, and every block offers them
 * through a `theme` style field. The blocks inside a container take the
 * container's theme.
 */

const themes: StyleDefinition[] = [
  { name: 'default', label: 'Default', style: {} },
  {
    name: 'grey',
    label: 'Grey',
    style: {
      '--theme-color': '#ecebeb',
      '--theme-foreground-color': '#000',
    },
  },
];

const blocks = config.blocks as unknown as Record<string, unknown>;
const saved: Record<string, unknown> = {};

const teaserSchema = () => ({
  title: 'Teaser',
  fieldsets: [{ id: 'default', title: 'Default', fields: ['href'] }],
  properties: { href: { title: 'Target' } },
  required: [],
});

beforeAll(() => {
  for (const key of ['themes', 'blocksConfig', 'plateBlocksConfig']) {
    saved[key] = blocks[key];
  }
  blocks.themes = themes;
  blocks.blocksConfig = {
    teaser: { id: 'teaser', title: 'Teaser', blockSchema: teaserSchema },
    // A block without a schema of its own.
    html: { id: 'html', title: 'HTML' },
    separator: { id: 'separator', title: 'Separator', blockThemes: false },
  };
  blocks.plateBlocksConfig = {
    p: {},
    h2: {},
    hr: { blockThemes: false },
    grid: {},
    accordion: {},
  };
});

afterAll(() => {
  Object.assign(blocks, saved);
});

const p = (text: string, extra: Record<string, unknown> = {}) => ({
  type: 'p',
  ...extra,
  children: [{ text }],
});
const teaser = (extra: Record<string, unknown> = {}) => ({
  type: 'ploneBlock',
  '@type': 'teaser',
  ...extra,
  children: [{ text: '' }],
});
const grid = (extra: Record<string, unknown>, ...blocksInside: object[]) => ({
  type: 'grid',
  id: 'g',
  gap: 'm',
  stack: true,
  ...extra,
  children: [{ type: 'grid_column', id: 'a', size: 1, children: blocksInside }],
});
const accordion = (
  extra: Record<string, unknown>,
  ...blocksInside: object[]
) => ({
  type: 'accordion',
  id: 'acc',
  exclusive: true,
  ...extra,
  children: [
    {
      type: 'accordion_panel',
      id: 'a',
      startOpen: false,
      anchor: '',
      children: [
        { type: 'accordion_panel_title', children: [{ text: 'A' }] },
        { type: 'accordion_panel_content', children: blocksInside },
      ],
    },
  ],
});

const createEditor = (value: object[]) => {
  const editor = createSlateEditor({
    plugins: [
      ...BaseBasicBlocksKit,
      BaseStyleFieldsPlugin,
      BaseGridPlugin,
      BaseGridColumnPlugin,
      ...BaseAccordionKit,
      // Plone blocks, as the Plone block adapter declares them.
      createSlatePlugin({
        key: 'ploneBlock',
        node: { isElement: true, isVoid: true },
      }),
    ],
    value: structuredClone(value) as Value,
  });
  editor.tf.normalize({ force: true });
  return editor;
};

const styleAt = (editor: any, path: number[]) =>
  getElementStyleFields(editor, editor.api.node(path)[0]);

describe('the Theme field', () => {
  it('is an Appearance field, with the themes as choices', () => {
    const schema = withThemeField(teaserSchema() as any, { themes });
    // In the properties, so the style fields apply it, and in no fieldset:
    // the hosts render it after the block's own settings.
    expect(schema.fieldsets).toEqual(teaserSchema().fieldsets);
    expect(isLayoutOrAppearanceField(schema, 'theme')).toBe(true);
    expect(schema.properties.theme).toMatchObject({
      widget: 'themeColorSwatch',
      default: 'default',
      choices: [
        ['default', 'Default'],
        ['grey', 'Grey'],
      ],
      styleField: { storeDefault: false },
    });
  });

  it('takes the Layout and Appearance fields out of the fieldsets', () => {
    // Such as an image's Default fieldset, or a Styling one of its own: the
    // hosts render them in their sections.
    const schema = {
      ...teaserSchema(),
      fieldsets: [
        { id: 'default', title: 'Default', fields: ['href', 'blockWidth'] },
        { id: 'link', title: 'Link', fields: ['url'] },
        { id: 'styling', title: 'Styling', fields: ['theme', 'align'] },
      ],
      properties: {
        href: {},
        url: {},
        blockWidth: { widget: 'width' },
        align: { widget: 'align' },
        theme: { title: 'Theme' },
      },
    } as any;
    expect(withThemeField(schema, { themes }).fieldsets).toBe(schema.fieldsets);
    for (const field of ['blockWidth', 'align', 'theme']) {
      expect(isLayoutOrAppearanceField(schema, field)).toBe(true);
    }
    expect(isLayoutOrAppearanceField(schema, 'href')).toBe(false);

    const own = withoutLayoutAndAppearance(schema);
    expect(own.fieldsets).toEqual([
      { id: 'default', title: 'Default', fields: ['href'] },
      { id: 'link', title: 'Link', fields: ['url'] },
    ]);
    // The style fields still apply them.
    expect(Object.keys(own.properties)).toEqual(Object.keys(schema.properties));
  });

  it('takes the size out only with the size widget', () => {
    const withSize = (size: object) =>
      ({
        fieldsets: [
          { id: 'default', title: 'Default', fields: ['alt', 'size'] },
        ],
        properties: { alt: {}, size },
      }) as any;

    const image = withSize({ widget: 'size' });
    expect(isLayoutOrAppearanceField(image, 'size')).toBe(true);
    expect(withoutLayoutAndAppearance(image).fieldsets[0].fields).toEqual([
      'alt',
    ]);

    // Another block's own field of the same name stays in its fieldset.
    for (const size of [{}, { type: 'integer' }, { widget: 'select' }]) {
      const own = withSize(size);
      expect(isLayoutOrAppearanceField(own, 'size')).toBe(false);
      expect(withoutLayoutAndAppearance(own)).toBe(own);
    }
  });

  it('keeps the first fieldset, even without fields', () => {
    const schema = {
      fieldsets: [{ id: 'default', title: 'Default', fields: ['align'] }],
      properties: { align: {} },
    } as any;
    expect(withoutLayoutAndAppearance(schema).fieldsets).toEqual([
      { id: 'default', title: 'Default', fields: [] },
    ]);
  });

  it("keeps a block's own theme field", () => {
    const own = {
      ...teaserSchema(),
      properties: { theme: { title: 'Mine' } },
    } as any;
    // It becomes a style field, so the block is painted with it.
    expect(withThemeField(own, { themes }).properties).toEqual({
      theme: { title: 'Mine', styleField: { storeDefault: false } },
    });
    for (const styleField of [true, false, { path: 'styles.theme' }]) {
      const marked = {
        ...teaserSchema(),
        properties: { theme: { title: 'Mine', styleField } },
      } as any;
      expect(withThemeField(marked, { themes })).toBe(marked);
    }
  });

  it("isn't a Layout field when no fieldset lists it, or it's hidden", () => {
    const schema = {
      fieldsets: [{ id: 'default', title: 'Default', fields: ['align'] }],
      properties: { blockWidth: {}, align: {}, theme: {} },
    } as any;
    expect(isLayoutOrAppearanceField(schema, 'align')).toBe(true);
    expect(isLayoutOrAppearanceField(schema, 'blockWidth')).toBe(false);
    // The Theme is offered without a fieldset.
    expect(isLayoutOrAppearanceField(schema, 'theme')).toBe(true);
    schema.properties.align = { mode: 'hidden' };
    schema.properties.theme = { mode: 'hidden' };
    expect(isLayoutOrAppearanceField(schema, 'align')).toBe(false);
    expect(isLayoutOrAppearanceField(schema, 'theme')).toBe(false);
  });

  it('is left out with less than two themes to choose from', () => {
    const schema = teaserSchema() as any;
    expect(withThemeField(schema, { themes: [themes[0]] })).toBe(schema);
  });

  it('is removed, with a note when one is given', () => {
    const schema = withoutThemeField(
      withThemeField(teaserSchema() as any, { themes }),
      'Takes the container’s theme.',
    );
    expect(schema.fieldsets.map((fieldset) => fieldset.id)).toEqual([
      'default',
    ]);
    expect(schema.properties).not.toHaveProperty('theme');
    expect(schema.description).toBe('Takes the container’s theme.');
  });

  it('is removed with the fieldset that only held it', () => {
    const schema = {
      ...teaserSchema(),
      fieldsets: [
        { id: 'default', title: 'Default', fields: ['theme'] },
        { id: 'colors', title: 'Colors', fields: ['theme'] },
        { id: 'link', title: 'Link', fields: ['href'] },
      ],
      properties: { href: {}, theme: {} },
    } as any;
    expect(withoutThemeField(schema).fieldsets).toEqual([
      { id: 'default', title: 'Default', fields: [] },
      { id: 'link', title: 'Link', fields: ['href'] },
    ]);
  });
});

describe('the blocks that offer a Theme', () => {
  it('reads the themes from config.blocks.themes', () => {
    expect(getBlockThemes()).toBe(themes);
  });

  it('is every Plone block, unless it opts out', () => {
    expect(offersBlockTheme('teaser', 'plone')).toBe(true);
    expect(offersBlockTheme('html', 'plone')).toBe(true);
    expect(offersBlockTheme('separator', 'plone')).toBe(false);
  });

  it('is every Plate.js block of plateBlocksConfig, unless it opts out', () => {
    expect(offersBlockTheme('p', 'plate')).toBe(true);
    expect(offersBlockTheme('grid', 'plate')).toBe(true);
    expect(offersBlockTheme('hr', 'plate')).toBe(false);
    expect(offersBlockTheme('grid_column', 'plate')).toBe(false);
  });

  it('gives a Plone block without a schema one with the Theme', () => {
    const editor = createEditor([p('')]);
    const schema = (getBlockConfig(editor, 'html')!.blockSchema as any)({});
    expect(schema.title).toBe('HTML');
    expect(schema.fieldsets).toEqual([]);
    expect(isLayoutOrAppearanceField(schema, 'theme')).toBe(true);
  });

  it('falls back to config.blocks.themes without a registry utility', () => {
    const resolve = withBlockThemeDefinitions(() => []);
    expect(resolve('theme', {})).toBe(themes);
    expect(resolve('align', {})).toEqual([]);
  });
});

describe('block themes on the page', () => {
  it('color a paragraph with the theme it chose', () => {
    const editor = createEditor([p('Hi', { theme: 'grey' })]);
    expect(styleAt(editor, [0])).toEqual({
      style: { '--theme-color': '#ecebeb', '--theme-foreground-color': '#000' },
      values: { theme: 'grey' },
    });
  });

  it('show the default theme on a block without one, without storing it', () => {
    const editor = createEditor([p('Hi'), teaser()]);
    expect(styleAt(editor, [0])).toEqual({
      style: {},
      values: { theme: 'default' },
    });
    expect(styleAt(editor, [1]).values).toMatchObject({ theme: 'default' });
    expect(editor.children[0]).not.toHaveProperty('theme');
    expect(editor.children[1]).not.toHaveProperty('theme');
  });

  it('color a Plone block and a container', () => {
    const editor = createEditor([
      teaser({ theme: 'grey' }),
      grid({ theme: 'grey' }, p('In')),
      accordion({ theme: 'grey' }, p('In')),
    ]);
    for (const path of [[0], [1], [2]]) {
      expect(styleAt(editor, path).values).toMatchObject({ theme: 'grey' });
    }
  });

  it('leave a block that opts out alone', () => {
    const editor = createEditor([
      { type: 'hr', theme: 'grey', children: [{ text: '' }] },
    ]);
    expect(styleAt(editor, [0])).toEqual({ style: {}, values: {} });
  });

  it('leave a paragraph nested in another block alone', () => {
    const editor = createEditor([
      {
        type: 'blockquote',
        children: [p('Quoted', { theme: 'grey' })],
      },
    ]);
    expect(styleAt(editor, [0, 0])).toEqual({ style: {}, values: {} });
  });

  it("make the blocks in a container take the container's theme", () => {
    const editor = createEditor([
      grid({ theme: 'grey' }, p('Text', { theme: 'grey' }), teaser()),
      accordion({}, p('Text', { theme: 'grey' })),
    ]);
    // The inner blocks have no theme of their own; their stored value is
    // kept for when they move out.
    expect(styleAt(editor, [0, 0, 0]).values).not.toHaveProperty('theme');
    expect(styleAt(editor, [0, 0, 1]).values).not.toHaveProperty('theme');
    expect(styleAt(editor, [1, 0, 1, 0]).values).not.toHaveProperty('theme');
    expect((editor.children[0] as any).children[0].children[0].theme).toBe(
      'grey',
    );
  });

  it("don't offer a Plone block in a container a Theme", () => {
    const editor = createEditor([grid({}, teaser())]);
    expect(editor.api.node([0, 0, 0])?.[0]).toMatchObject({
      '@type': 'teaser',
    });
    const schema = (
      getBlockConfig(editor, 'teaser', { at: [0, 0, 0] })!.blockSchema as any
    )({});
    // Its settings show the grid's theme instead (see `LayoutAndAppearance`).
    expect(schema.properties).not.toHaveProperty('theme');
  });

  it('leave the blocks in a container without a Theme their own', () => {
    const plateBlocksConfig = blocks.plateBlocksConfig as Record<string, any>;
    blocks.plateBlocksConfig = {
      ...plateBlocksConfig,
      grid: { blockThemes: false },
      accordion: { blockThemes: false },
    };
    try {
      const editor = createEditor([
        grid({}, p('Text', { theme: 'grey' }), teaser({ theme: 'grey' })),
        accordion({}, p('Text', { theme: 'grey' })),
      ]);
      for (const path of [
        [0, 0, 0],
        [0, 0, 1],
        [1, 0, 1, 0],
      ]) {
        expect(styleAt(editor, path).values).toMatchObject({ theme: 'grey' });
      }
    } finally {
      blocks.plateBlocksConfig = plateBlocksConfig;
    }
  });

  it("can't set the Theme of a block in a container", () => {
    const editor = createEditor([grid({}, p('In')), p('Out')]);
    setStyleFieldOnEditor(editor, 'theme', 'grey', { at: [0, 0, 0] });
    setStyleFieldOnEditor(editor, 'theme', 'grey', { at: [1] });
    expect(
      (editor.children[0] as any).children[0].children[0],
    ).not.toHaveProperty('theme');
    expect((editor.children[1] as any).theme).toBe('grey');
  });

  it('removes the stored theme when it is reset', () => {
    const editor = createEditor([
      p('One', { theme: 'grey' }),
      p('Two', { styles: { theme: 'grey', align: 'left' } }),
    ]);
    resetStyleFieldOnEditor(editor, 'theme', { at: [0] });
    resetStyleFieldOnEditor(editor, 'theme', { at: [1] });
    expect(editor.children[0]).not.toHaveProperty('theme');
    expect(editor.children[1]).not.toHaveProperty('theme');
    expect((editor.children[1] as any).styles).toEqual({ align: 'left' });
  });

  it('ignore a theme that the site no longer has', () => {
    const editor = createEditor([p('Hi', { theme: 'neon' })]);
    expect(styleAt(editor, [0])).toEqual({
      style: {},
      values: { theme: 'default' },
    });
    expect((editor.children[0] as any).theme).toBe('neon');
  });
});
