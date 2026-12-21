import { act, render } from '@testing-library/react';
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
  blocks.blocksConfig = { teaser: { id: 'teaser', title: 'Teaser' } };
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
