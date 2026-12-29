import { composeSchema } from '@plone/helpers';
import config from '@plone/registry';
import { createSlateEditor, createSlatePlugin, type Value } from 'platejs';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { BaseBasicBlocksKit } from './basic-blocks-base-kit';
import { withoutFields } from './containers/inner-block-schema';
import {
  BaseStyleFieldsPlugin,
  getElementStyleFields,
  getNativeBlockSchema,
} from './style-fields-plugin';

/*
 * A native block with a `theme` style field, its own theme definitions,
 * and a blocks parent: card › card_body › blocks.
 */

const themes = [
  { name: 'default', label: 'Default', style: {} },
  {
    name: 'sand',
    label: 'Sand',
    style: { '--theme-color': '#f5deb3', '--theme-foreground-color': '#000' },
  },
];

const cardSchema = () => ({
  title: 'Card',
  fieldsets: [{ id: 'default', title: 'Default', fields: ['theme', 'title'] }],
  properties: {
    theme: { title: 'Background', default: 'default', styleField: true },
    title: { title: 'Title' },
  },
  required: [],
});

const cardPlugins = (options: Record<string, unknown> = {}) => [
  createSlatePlugin({
    key: 'card',
    node: { isContainer: true, isElement: true },
    options: {
      schema: cardSchema,
      styleDefinitions: { theme: themes },
      container: {
        type: 'card',
        blocksParent: 'card_body',
        allowedBlocks: ['p', 'card'],
        nestable: true,
        label: () => 'Card',
      },
      ...options,
    },
  }),
  createSlatePlugin({
    key: 'card_body',
    node: { isContainer: true, isElement: true },
  }),
];

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const card = (extra: Record<string, unknown>, ...blocks: object[]) => ({
  type: 'card',
  ...extra,
  children: [{ type: 'card_body', children: blocks }],
});

const createEditor = (value: object[], options = {}) => {
  const editor = createSlateEditor({
    plugins: [
      ...BaseBasicBlocksKit,
      BaseStyleFieldsPlugin,
      ...cardPlugins(options),
    ],
    value: structuredClone(value) as Value,
  });
  editor.tf.normalize({ force: true });
  return editor;
};

// The registry's definitions, the fallback for blocks without their own.
const registryThemes = vi.fn((_args: Record<string, unknown>) => themes);

beforeAll(() => {
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'theme',
    method: registryThemes as any,
  });
});

describe('style fields of native blocks', () => {
  it('resolves a style field from the block’s own definitions', () => {
    const editor = createEditor([card({ theme: 'sand' }, p('Hi'))]);
    const { style, values } = getElementStyleFields(
      editor,
      editor.children[0] as any,
    );
    expect(values).toEqual({ theme: 'sand' });
    expect(style).toEqual({
      '--theme-color': '#f5deb3',
      '--theme-foreground-color': '#000',
    });
  });

  it('applies the default of a style field, also to nested blocks', () => {
    const editor = createEditor([card({}, p('Outer'), card({}, p('Inner')))]);
    const outer = editor.children[0] as any;
    expect(outer.theme).toBe('default');
    expect(outer.children[0].children[1].theme).toBe('default');
  });

  it('replaces a value the definitions do not have with the default', () => {
    const editor = createEditor([card({ theme: 'unknown' }, p('Hi'))]);
    expect((editor.children[0] as any).theme).toBe('default');
  });

  it('falls back to the registry when the block has no own definitions', () => {
    const editor = createEditor([card({ theme: 'sand' }, p('Hi'))], {
      styleDefinitions: undefined,
    });
    registryThemes.mockClear();
    const { values } = getElementStyleFields(editor, editor.children[0] as any);
    expect(values).toEqual({ theme: 'sand' });
    expect(registryThemes).toHaveBeenCalled();
  });

  it('prefers the block’s own definitions to the registry', () => {
    const editor = createEditor([card({ theme: 'sand' }, p('Hi'))]);
    registryThemes.mockClear();
    getElementStyleFields(editor, editor.children[0] as any);
    expect(registryThemes).not.toHaveBeenCalled();
  });

  it('passes the data of the container to the definitions', () => {
    const editor = createEditor(
      [card({ id: 'outer' }, card({ theme: 'sand' }, p('Hi')))],
      { styleDefinitions: undefined },
    );
    const inner = (editor.children[0] as any).children[0].children[0];
    registryThemes.mockClear();
    getElementStyleFields(editor, inner);
    expect(registryThemes).toHaveBeenCalledWith(
      expect.objectContaining({
        container: expect.objectContaining({ id: 'outer' }),
      }),
    );
  });

  it('does not trust a path that is not the path of the element anymore', () => {
    const editor = createEditor(
      [
        card({ id: 'first' }, p('One')),
        card({ id: 'outer' }, card({ theme: 'sand' }, p('Hi'))),
      ],
      { styleDefinitions: undefined },
    );
    const inner = (editor.children[1] as any).children[0].children[0];
    // A block is inserted before: a component that did not render again
    // still has the old path, which is now in the first card.
    editor.tf.insertNodes(card({ id: 'new' }, card({}, p('New'))) as any, {
      at: [0],
    });
    registryThemes.mockClear();
    getElementStyleFields(editor, inner, [1, 0, 0]);
    expect(registryThemes).toHaveBeenCalledWith(
      expect.objectContaining({
        container: expect.objectContaining({ id: 'outer' }),
      }),
    );
  });

  it('reads definitions from the plugin options with a function', () => {
    const editor = createEditor([card({ theme: 'night' }, p('Hi'))], {
      palette: [
        { name: 'night', label: 'Night', style: { '--theme-color': '#111' } },
      ],
      styleDefinitions: (options: any) => ({ theme: options.palette }),
    });
    const { style, values } = getElementStyleFields(
      editor,
      editor.children[0] as any,
    );
    expect(values).toEqual({ theme: 'night' });
    expect(style).toEqual({ '--theme-color': '#111' });
  });

  it('gives a schema function the plugin options', () => {
    const editor = createEditor([card({}, p('Hi'))], {
      fallback: 'sand',
      schema: ({ options }: any) => ({
        ...cardSchema(),
        properties: {
          theme: {
            title: 'Background',
            default: options.fallback,
            styleField: true,
          },
        },
      }),
    });
    expect((editor.children[0] as any).theme).toBe('sand');
  });

  it('leaves blocks without a settings schema alone', () => {
    const editor = createEditor([p('Plain')]);
    expect(getElementStyleFields(editor, editor.children[0] as any)).toEqual({
      style: {},
      values: {},
    });
  });
});

describe('style fields of Plone blocks in a container', () => {
  const blocks = config.blocks as Record<string, unknown>;
  const teaserSchema = () => ({
    title: 'Teaser',
    fieldsets: [{ id: 'default', title: 'Default', fields: ['theme'] }],
    properties: {
      theme: { title: 'Background', default: 'default', styleField: true },
    },
    required: [],
  });
  const teaser = {
    type: 'ploneBlock',
    '@type': 'teaser',
    theme: 'sand',
    children: [{ text: '' }],
  };
  // A container that doesn't offer a teaser its own background.
  const withoutTeaserTheme = {
    container: {
      type: 'card',
      blocksParent: 'card_body',
      allowedBlocks: ['p', 'teaser'],
      label: () => 'Card',
      blocksConfig: {
        teaser: {
          schemaEnhancer: (schema: any) => ({
            ...schema,
            properties: {},
            fieldsets: [],
          }),
        },
      },
    },
  };
  let blocksConfig: unknown;

  beforeAll(() => {
    blocksConfig = blocks.blocksConfig;
    blocks.blocksConfig = {
      ...(blocksConfig as object),
      teaser: { id: 'teaser', blockSchema: teaserSchema },
    };
    return () => {
      blocks.blocksConfig = blocksConfig;
    };
  });

  const editorWith = (value: object[]) =>
    createSlateEditor({
      plugins: [
        ...BaseBasicBlocksKit,
        BaseStyleFieldsPlugin,
        ...cardPlugins(withoutTeaserTheme),
      ],
      value: structuredClone(value) as Value,
    });

  it('renders the style fields of a Plone block outside a container', () => {
    const editor = editorWith([teaser]);
    expect(
      getElementStyleFields(editor, editor.children[0] as any).values,
    ).toEqual({ theme: 'sand' });
  });

  it('renders and stores the style fields that a schema enhancer adds', () => {
    const teaserConfig = (blocks.blocksConfig as any).teaser;
    (blocks.blocksConfig as any).teaser = {
      ...teaserConfig,
      blockSchema: { ...teaserSchema(), fieldsets: [], properties: {} },
      variations: [
        {
          id: 'colored',
          title: 'Colored',
          schemaEnhancer: () => {
            const schema = teaserSchema() as any;
            schema.properties.theme.default = 'sand';
            return schema;
          },
        },
      ],
    };
    try {
      const plain = { ...teaser, theme: undefined };
      const editor = editorWith([plain, { ...plain, variation: 'colored' }]);
      editor.tf.normalize({ force: true });
      expect(
        editor.children.map(
          (node) => getElementStyleFields(editor, node as any).values.theme,
        ),
      ).toEqual([undefined, 'sand']);
      expect(editor.children.map((node) => node.theme)).toEqual([
        undefined,
        'sand',
      ]);
    } finally {
      (blocks.blocksConfig as any).teaser = teaserConfig;
    }
  });

  it('prefers the definitions in the block config to the registry', () => {
    const own = [{ name: 'plain', label: 'Plain', style: undefined }];
    const teaserConfig = (blocks.blocksConfig as any).teaser;
    (blocks.blocksConfig as any).teaser = {
      ...teaserConfig,
      styleDefinitions: { theme: own },
    };
    try {
      const editor = editorWith([{ ...teaser, theme: 'plain' }]);
      registryThemes.mockClear();
      expect(getElementStyleFields(editor, editor.children[0] as any)).toEqual({
        style: {},
        values: { theme: 'plain' },
      });
      expect(registryThemes).not.toHaveBeenCalled();
    } finally {
      (blocks.blocksConfig as any).teaser = teaserConfig;
    }
  });

  it("doesn't render a style field that the container doesn't offer", () => {
    const editor = editorWith([card({}, teaser)]);
    const inner = (editor.children[0] as any).children[0].children[0];
    expect(getElementStyleFields(editor, inner)).toEqual({
      style: {},
      values: {},
    });
    // The stored value is kept.
    expect(inner.theme).toBe('sand');
  });
});

describe('the schemaEnhancer of a native block', () => {
  const blocks = config.blocks as unknown as Record<string, unknown>;
  let plateBlocksConfig: unknown;
  beforeEach(() => {
    plateBlocksConfig = blocks.plateBlocksConfig;
  });
  afterEach(() => {
    blocks.plateBlocksConfig = plateBlocksConfig;
  });

  const tones = [
    { name: 'calm', label: 'Calm', style: { '--tone': 'blue' } },
    { name: 'loud', label: 'Loud', style: { '--tone': 'red' } },
  ];
  const addTone = ({ schema }: any) => {
    schema.fieldsets[0].fields.push('tone');
    schema.properties.tone = {
      title: 'Tone',
      default: 'calm',
      styleField: true,
    };
    return schema;
  };
  const fieldsOf = (editor: any, path: number[]) => {
    const node = editor.api.node(path)[0];
    const schema = getNativeBlockSchema(editor, node, path) as any;
    return Object.keys(schema?.({ formData: node }).properties ?? {});
  };
  const options = { styleDefinitions: { theme: themes, tone: tones } };

  it('adds a style field, whose default is stored and rendered', () => {
    blocks.plateBlocksConfig = { card: { schemaEnhancer: addTone } };
    const editor = createEditor(
      [card({ tone: 'loud' }, p('A'), card({}, p('B')))],
      options,
    );
    const [outer] = editor.children as any[];
    const inner = outer.children[0].children[1];
    expect(inner.tone).toBe('calm');
    expect(getElementStyleFields(editor, outer).values.tone).toBe('loud');
    expect(getElementStyleFields(editor, outer).style).toMatchObject({
      '--tone': 'red',
    });
  });

  it("composes with the others, on a copy of the block's schema", () => {
    const shared = cardSchema();
    const withoutTitle = ({ schema }: any) => {
      delete schema.properties.title;
      return schema;
    };
    blocks.plateBlocksConfig = {
      card: { schemaEnhancer: composeSchema(addTone, withoutTitle) },
    };
    const editor = createEditor([card({}, p('A'))], {
      ...options,
      schema: shared,
    });
    expect(fieldsOf(editor, [0])).toEqual(['theme', 'tone']);
    expect(shared).toEqual(cardSchema());
  });

  it('gives settings to a block without a schema', () => {
    blocks.plateBlocksConfig = {
      p: { blockThemes: false, schemaEnhancer: addTone },
    };
    const editor = createEditor([p('A')]);
    expect(fieldsOf(editor, [0])).toEqual(['tone']);
  });

  it("applies before the rules of the block's container", () => {
    blocks.plateBlocksConfig = {
      p: { blockThemes: false, schemaEnhancer: addTone },
    };
    config.registerUtility({
      type: 'styleFieldDefinition',
      name: 'tone',
      method: () => tones,
    });
    const editor = createEditor([p('A'), card({}, p('B'))], {
      container: {
        type: 'card',
        blocksParent: 'card_body',
        allowedBlocks: ['p'],
        label: () => 'Card',
        blocksConfig: {
          p: {
            schemaEnhancer: (schema: any) =>
              withoutFields(schema, ['tone'], 'Not in a card.'),
          },
        },
      },
    });
    expect(fieldsOf(editor, [0])).toEqual(['tone']);
    expect(fieldsOf(editor, [1, 0, 0])).toEqual([]);
    // A field that the container removes gets no default.
    expect((editor.children[0] as any).tone).toBe('calm');
    expect((editor.children[1] as any).children[0].children[0].tone).toBe(
      undefined,
    );
  });
});
