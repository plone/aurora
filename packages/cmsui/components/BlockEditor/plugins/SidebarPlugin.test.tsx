import { act, fireEvent, render, within } from '@testing-library/react';
import config from '@plone/registry';
import {
  createPlatePlugin,
  PlateEditor,
  useEditorRef,
} from '@plone/plate/components/editor';
import { BaseBasicBlocksKit } from '@plone/plate/components/editor/plugins/basic-blocks-base-kit';
import { GridKit } from '@plone/plate/components/editor/plugins/grid/grid-kit';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import { SidebarPlugin } from './SidebarPlugin';

const state = vi.hoisted(() => ({ renders: 0 }));

vi.mock(
  '@plone/plate/components/ui/layout-and-appearance',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('@plone/plate/components/ui/layout-and-appearance')
      >();
    return {
      ...original,
      LayoutAndAppearance: (
        props: Parameters<typeof original.LayoutAndAppearance>[0],
      ) => {
        state.renders += 1;
        return <original.LayoutAndAppearance {...props} />;
      },
    };
  },
);

// Its caption decides its alignment and its theme.
const linkedSchema = {
  title: 'Linked',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['caption', 'align'] },
  ],
  properties: {
    caption: {
      title: 'Caption',
      onChangeSideEffects: () => ({ align: 'center', theme: 'grey' }),
    },
    align: { title: 'Alignment', default: 'left', styleField: true },
  },
  required: [],
};

const blocks = config.blocks as unknown as Record<string, unknown>;
const saved: Record<string, unknown> = {};
let sidebar: HTMLElement;

beforeAll(() => {
  for (const key of ['themes', 'blocksConfig', 'plateBlocksConfig']) {
    saved[key] = blocks[key];
  }
  blocks.themes = [
    { name: 'default', label: 'Default', style: {} },
    { name: 'grey', label: 'Grey', style: {} },
  ];
  blocks.blocksConfig = {
    teaser: { id: 'teaser', title: 'Teaser' },
    linked: {
      id: 'linked',
      title: 'Linked',
      blockSchema: linkedSchema,
      settingsActions: ({ data, onChangeBlock }: any) => (
        <button
          type="button"
          onClick={() => onChangeBlock({ ...data, align: 'right' })}
        >
          To the right
        </button>
      ),
    },
  };
  blocks.plateBlocksConfig = { p: {}, grid: {} };
});

afterAll(() => {
  Object.assign(blocks, saved);
});

beforeEach(() => {
  sidebar = document.createElement('aside');
  sidebar.id = 'sidebar';
  document.body.replaceChildren(sidebar);
});

// Plone blocks, as the Plone block adapter declares them.
const PloneBlock = createPlatePlugin({
  key: 'ploneBlock',
  node: { isElement: true, isVoid: true },
});

const renderEditor = (value: object[]) => {
  let editor: any;
  function Capture() {
    editor = useEditorRef();
    return null;
  }
  render(
    <PlateEditor
      editorConfig={{
        plugins: [...BaseBasicBlocksKit, ...GridKit, PloneBlock, SidebarPlugin],
      }}
      value={value as any}
      onChange={() => {}}
    >
      <Capture />
    </PlateEditor>,
  );
  return editor;
};

const p = (text: string) => ({ type: 'p', children: [{ text }] });

it('renders the settings again when the block changes, not the caret', async () => {
  const editor = renderEditor([p('Some text'), p('More')]);
  await act(async () => editor.tf.select({ path: [0, 0], offset: 0 }));
  expect(sidebar).toHaveTextContent('Appearance');

  state.renders = 0;
  await act(async () => editor.tf.select({ path: [0, 0], offset: 4 }));
  expect(state.renders).toBe(0);

  await act(async () => editor.tf.setNodes({ theme: 'grey' }, { at: [0] }));
  expect(state.renders).toBeGreaterThan(0);
});

it('follows its block when one is inserted above it', async () => {
  const editor = renderEditor([p('Some text')]);
  await act(async () => editor.tf.select({ path: [0, 0], offset: 0 }));
  await act(async () => editor.tf.insertNodes(p('Above'), { at: [0] }));
  const grey = sidebar.querySelector<HTMLElement>('input[value="grey"]')!;
  await act(async () => grey.click());
  expect(editor.children[0]).not.toHaveProperty('theme');
  expect(editor.children[1].theme).toBe('grey');
});

it("follows the theme of the block's container", async () => {
  const editor = renderEditor([
    {
      type: 'grid',
      id: 'g',
      gap: 'm',
      stack: true,
      children: [
        {
          type: 'grid_column',
          id: 'a',
          size: 1,
          children: [
            {
              type: 'ploneBlock',
              '@type': 'teaser',
              children: [{ text: '' }],
            },
          ],
        },
      ],
    },
    p(''),
  ]);
  await act(async () => editor.tf.select({ path: [0, 0, 0, 0], offset: 0 }));
  const inherited = () =>
    sidebar.querySelector('[data-block-theme-inherited] strong');
  expect(inherited()).toHaveTextContent('Default');
  await act(async () => editor.tf.setNodes({ theme: 'grey' }, { at: [0] }));
  expect(inherited()).toHaveTextContent('Grey');
});

it('shows the fields of the selected variation and of the block enhancer', async () => {
  const widgets = config.widgets as any;
  const savedDefault = widgets.default;
  widgets.default = ({ name }: any) => <input aria-label={name} />;
  const addField =
    (name: string) =>
    ({ schema }: any) => {
      schema.fieldsets[0].fields.push(name);
      schema.properties[name] = { title: name };
      return schema;
    };
  const blocksConfig = blocks.blocksConfig as Record<string, any>;
  blocks.blocksConfig = {
    ...blocksConfig,
    linked: {
      ...blocksConfig.linked,
      schemaEnhancer: addField('credit'),
      variations: [
        { id: 'default', title: 'Default', isDefault: true },
        { id: 'cards', title: 'Cards', schemaEnhancer: addField('columns') },
      ],
    },
  };
  try {
    const editor = renderEditor([
      { type: 'ploneBlock', '@type': 'linked', children: [{ text: '' }] },
      p(''),
    ]);
    await act(async () => editor.tf.select({ path: [0, 0], offset: 0 }));
    expect(within(sidebar).getByLabelText('credit')).toBeInTheDocument();
    expect(within(sidebar).queryByLabelText('columns')).toBeNull();

    await act(async () =>
      editor.tf.setNodes({ variation: 'cards' } as any, { at: [0] }),
    );
    expect(within(sidebar).getByLabelText('columns')).toBeInTheDocument();
    expect(within(sidebar).getByLabelText('credit')).toBeInTheDocument();
  } finally {
    widgets.default = savedDefault;
    blocks.blocksConfig = blocksConfig;
  }
});

it('shows and writes the fields that an enhancer adds to a Plate.js block', async () => {
  const widgets = config.widgets as any;
  const savedDefault = widgets.default;
  widgets.default = ({ name, value, onChange }: any) => (
    <input
      aria-label={name}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  const plateBlocksConfig = blocks.plateBlocksConfig as Record<string, any>;
  blocks.plateBlocksConfig = {
    ...plateBlocksConfig,
    p: {
      schemaEnhancer: ({ schema }: any) => {
        schema.fieldsets[0].fields.push('kicker');
        schema.properties.kicker = { title: 'Kicker' };
        return schema;
      },
    },
  };
  try {
    const editor = renderEditor([p('Some text')]);
    await act(async () => editor.tf.select({ path: [0, 0], offset: 0 }));
    await act(async () => {
      fireEvent.change(within(sidebar).getByLabelText('kicker'), {
        target: { value: 'News' },
      });
    });
    expect(editor.children[0]).toMatchObject({ type: 'p', kicker: 'News' });
    expect(sidebar).toHaveTextContent('Appearance');
  } finally {
    widgets.default = savedDefault;
    blocks.plateBlocksConfig = plateBlocksConfig;
  }
});

it('writes the Layout and Appearance fields other settings change', async () => {
  const widgets = config.widgets as any;
  const savedDefault = widgets.default;
  widgets.default = ({ name, value, onChange }: any) => (
    <input
      aria-label={name}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  try {
    const editor = renderEditor([
      { type: 'ploneBlock', '@type': 'linked', children: [{ text: '' }] },
      p(''),
    ]);
    await act(async () => editor.tf.select({ path: [0, 0], offset: 0 }));
    await act(async () => {
      fireEvent.change(within(sidebar).getByLabelText('caption'), {
        target: { value: 'Hi' },
      });
    });
    expect(editor.children[0]).toMatchObject({
      caption: 'Hi',
      align: 'center',
      theme: 'grey',
    });
    await act(async () => {
      fireEvent.click(within(sidebar).getByText('To the right'));
    });
    expect(editor.children[0]).toMatchObject({ align: 'right', theme: 'grey' });
  } finally {
    widgets.default = savedDefault;
  }
});
