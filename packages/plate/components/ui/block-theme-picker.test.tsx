import * as React from 'react';

import config from '@plone/registry';
import type { StyleDefinition } from '@plone/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createSlatePlugin } from 'platejs';
import { useEditorRef } from 'platejs/react';

import { PlateEditor } from '../editor';
import { AccordionKit } from '../editor/plugins/accordion/accordion-kit';
import { BaseBasicBlocksKit } from '../editor/plugins/basic-blocks-base-kit';
import { setSettingsTarget } from '../editor/plugins/block-settings';
import { GridKit } from '../editor/plugins/grid/grid-kit';
import { BaseStyleFieldsKit } from '../editor/plugins/style-fields-base-kit';
import { LayoutAndAppearance } from './layout-and-appearance';
import { BlockThemePicker } from './block-theme-picker';
import { BlockThemeToolbarButton } from './block-theme-toolbar-button';
import { Toolbar } from './toolbar';

/*
 * The Theme of the grid and the accordion, in their settings, from
 * `config.blocks.themes`.
 */

const themes: StyleDefinition[] = [
  { name: 'default', label: 'Default', style: {} },
  {
    name: 'grey',
    label: 'Grey',
    style: { '--theme-color': '#ecebeb', '--theme-foreground-color': '#000' },
  },
];

const blocks = config.blocks as unknown as Record<string, unknown>;
const saved: Record<string, unknown> = {};

beforeAll(() => {
  saved.themes = blocks.themes;
  saved.plateBlocksConfig = blocks.plateBlocksConfig;
  blocks.themes = themes;
  blocks.plateBlocksConfig = { p: {}, grid: {}, accordion: {} };
});

afterAll(() => {
  Object.assign(blocks, saved);
});

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const grid = {
  type: 'grid',
  id: 'g',
  gap: 'm',
  stack: true,
  children: [{ type: 'grid_column', id: 'a', size: 1, children: [p('A')] }],
};
const accordion = {
  type: 'accordion',
  id: 'acc',
  exclusive: true,
  children: [
    {
      type: 'accordion_panel',
      id: 'a',
      startOpen: false,
      anchor: '',
      children: [
        { type: 'accordion_panel_title', children: [{ text: 'A' }] },
        { type: 'accordion_panel_content', children: [p('In')] },
      ],
    },
  ],
};

function Capture({ onEditor }: { onEditor: (editor: any) => void }) {
  onEditor(useEditorRef());
  return null;
}

const renderSettings = async (value: object[], type: string, id: string) => {
  const sidebar = document.createElement('aside');
  document.body.appendChild(sidebar);
  let editor: any;
  render(
    <PlateEditor
      editorConfig={{
        plugins: [
          ...BaseBasicBlocksKit,
          ...BaseStyleFieldsKit,
          ...GridKit,
          ...AccordionKit,
        ],
      }}
      value={value as any}
      settingsContainer={() => sidebar}
      onChange={() => {}}
    >
      <Capture onEditor={(ed) => (editor = ed)} />
    </PlateEditor>,
  );
  await act(async () => setSettingsTarget(editor, { type, id }));
  return { editor, side: within(sidebar) };
};

describe('the Theme picker', () => {
  it('shows a choice for each theme, with its colors', () => {
    const { getByRole } = render(
      <BlockThemePicker label="Theme" themes={themes} onChange={() => {}} />,
    );
    const group = getByRole('radiogroup', { name: 'Theme' });
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    expect(within(group).getByRole('radio', { name: 'Default' })).toBeChecked();
    const swatch = group.querySelector(
      '[data-block-theme-swatch="grey"]',
    ) as HTMLElement;
    expect(swatch.style.getPropertyValue('--theme-color')).toBe('#ecebeb');
  });

  it('marks the default theme', () => {
    const { container } = render(
      <BlockThemePicker themes={themes} onChange={() => {}} />,
    );
    const marked = container.querySelector('[data-block-theme-default]');
    expect(marked?.closest('label')).toHaveTextContent('Default');
  });

  it('previews the theme a keyboard user reaches', () => {
    const { container, getByRole } = render(
      <BlockThemePicker
        label="Theme"
        themes={themes}
        value="grey"
        onChange={() => {}}
      />,
    );
    expect(document.querySelector('[data-block-theme-preview]')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => getByRole('radio', { name: 'Grey' }).focus());
    const preview = document.querySelector(
      '[data-block-theme-preview="grey"]',
    ) as HTMLElement;
    // It floats outside the settings, so their scrolling doesn't cut it off.
    expect(container).not.toContainElement(preview);
    expect(preview).toHaveTextContent('Block title');
    expect(preview).toHaveTextContent('Grey · chosen');
    // It's a picture of the theme: the radio keeps its name.
    expect(preview).toHaveAttribute('aria-hidden', 'true');
  });

  it('offers to reset a theme other than the default', () => {
    let reset = 0;
    const { getByRole, queryByRole, rerender } = render(
      <BlockThemePicker
        themes={themes}
        value="grey"
        onChange={() => {}}
        onReset={() => (reset += 1)}
      />,
    );
    fireEvent.click(getByRole('button', { name: 'Reset to default' }));
    expect(reset).toBe(1);
    rerender(
      <BlockThemePicker
        themes={themes}
        value="default"
        onChange={() => {}}
        onReset={() => (reset += 1)}
      />,
    );
    expect(queryByRole('button', { name: 'Reset to default' })).toBeNull();
  });

  it("doesn't offer to reset while it can't be changed", () => {
    for (const props of [{ isDisabled: true }, { isReadOnly: true }]) {
      const { queryByRole, unmount } = render(
        <BlockThemePicker
          themes={themes}
          value="grey"
          onChange={() => {}}
          onReset={() => {}}
          {...props}
        />,
      );
      expect(queryByRole('button', { name: 'Reset to default' })).toBeNull();
      unmount();
    }
  });

  it('says when the theme the block stores no longer exists', () => {
    const { getByRole, getByText } = render(
      <BlockThemePicker
        label="Theme"
        themes={themes}
        value="neon"
        onChange={() => {}}
        onReset={() => {}}
      />,
    );
    expect(getByText(/The theme “neon” doesn't exist anymore/)).toBeTruthy();
    // The block shows the default theme, and can go back to it.
    expect(getByRole('radio', { name: 'Default' })).toBeChecked();
    expect(getByRole('button', { name: 'Reset to default' })).toBeTruthy();
  });

  it('shows nothing with less than two themes', () => {
    const { container } = render(
      <BlockThemePicker themes={[themes[0]]} onChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('the Theme in the settings of containers', () => {
  it("sets the grid's theme", async () => {
    const { editor, side } = await renderSettings([grid, p('')], 'grid', 'g');
    const group = side.getByRole('radiogroup', { name: 'Theme' });
    await act(async () => {
      fireEvent.click(within(group).getByRole('radio', { name: 'Grey' }));
    });
    expect(editor.children[0].theme).toBe('grey');
  });

  it("sets the accordion's theme", async () => {
    const { editor, side } = await renderSettings(
      [accordion, p('')],
      'accordion',
      'acc',
    );
    const group = side.getByRole('radiogroup', { name: 'Theme' });
    await act(async () => {
      fireEvent.click(within(group).getByRole('radio', { name: 'Grey' }));
    });
    expect(editor.children[0].theme).toBe('grey');
  });
});

function InnerLayoutAndAppearance({ path }: { path: number[] }) {
  const editor = useEditorRef();
  const node = editor.api.node(path)?.[0];
  return node ? (
    <div data-testid="inner">
      <LayoutAndAppearance node={node as any} path={path} />
    </div>
  ) : null;
}

describe('the Theme of a block inside a container', () => {
  it("shows the grid's theme, and leads to the grid's settings", async () => {
    const sidebar = document.createElement('aside');
    document.body.appendChild(sidebar);
    const { getByTestId } = render(
      <PlateEditor
        editorConfig={{
          plugins: [...BaseBasicBlocksKit, ...BaseStyleFieldsKit, ...GridKit],
        }}
        value={[{ ...grid, theme: 'grey' }, p('')] as any}
        settingsContainer={() => sidebar}
        onChange={() => {}}
      >
        <InnerLayoutAndAppearance path={[0, 0, 0]} />
      </PlateEditor>,
    );
    const inner = within(getByTestId('inner'));
    expect(
      getByTestId('inner').querySelector('[data-block-theme-inherited]'),
    ).toHaveTextContent(/Grey, from the Grid/);
    // It can't be changed there.
    expect(inner.queryByRole('radiogroup')).toBeNull();
    await act(async () => {
      fireEvent.click(
        inner.getByRole('button', { name: 'Change it in the Grid' }),
      );
    });
    expect(
      within(sidebar).getByRole('radiogroup', { name: 'Theme' }),
    ).toBeTruthy();
  });

  it('offers the Theme of a block outside a container', () => {
    const { getByTestId } = render(
      <PlateEditor
        editorConfig={{
          plugins: [...BaseBasicBlocksKit, ...BaseStyleFieldsKit],
        }}
        value={[p('Out')] as any}
        onChange={() => {}}
      >
        <InnerLayoutAndAppearance path={[0]} />
      </PlateEditor>,
    );
    expect(
      within(getByTestId('inner')).getByRole('radiogroup', { name: 'Theme' }),
    ).toBeTruthy();
  });
});

const renderInEditor = (value: object[], children: React.ReactNode) => {
  let editor: any;
  const view = render(
    <PlateEditor
      editorConfig={{
        plugins: [...BaseBasicBlocksKit, ...BaseStyleFieldsKit, ...GridKit],
      }}
      value={value as any}
      onChange={() => {}}
    >
      <Capture onEditor={(ed) => (editor = ed)} />
      {children}
    </PlateEditor>,
  );
  return { ...view, editor };
};

describe('choosing the default theme in the settings', () => {
  it('removes the stored one', async () => {
    const { editor, getByTestId } = renderInEditor(
      [{ ...p('Text'), theme: 'grey' }],
      <InnerLayoutAndAppearance path={[0]} />,
    );
    await act(async () => {
      fireEvent.click(
        within(getByTestId('inner')).getByRole('radio', { name: 'Default' }),
      );
    });
    expect(editor.children[0]).not.toHaveProperty('theme');
  });

  it('stores it when the block has another default', async () => {
    const plugin = createSlatePlugin({
      key: 'own_theme',
      node: { isElement: true },
      options: {
        schema: {
          title: 'Own theme',
          fieldsets: [],
          properties: { theme: { default: 'grey', styleField: true } },
          required: [],
        },
      },
    });
    let editor: any;
    const { getByTestId } = render(
      <PlateEditor
        editorConfig={{
          plugins: [...BaseBasicBlocksKit, ...BaseStyleFieldsKit, plugin],
        }}
        value={
          [
            { type: 'own_theme', theme: 'grey', children: [{ text: '' }] },
          ] as any
        }
        onChange={() => {}}
      >
        <Capture onEditor={(ed) => (editor = ed)} />
        <InnerLayoutAndAppearance path={[0]} />
      </PlateEditor>,
    );
    await act(async () => {
      fireEvent.click(
        within(getByTestId('inner')).getByRole('radio', { name: 'Default' }),
      );
    });
    expect(editor.children[0].theme).toBe('default');
  });
});

describe('the Theme of a container the site no longer has', () => {
  it('is named in the settings of a block inside it', () => {
    const { getByTestId } = renderInEditor(
      [{ ...grid, theme: 'neon' }, p('')],
      <InnerLayoutAndAppearance path={[0, 0, 0]} />,
    );
    expect(getByTestId('inner')).toHaveTextContent(
      /The theme “neon” doesn't exist anymore/,
    );
    expect(
      getByTestId('inner').querySelector('[data-block-theme-inherited]'),
    ).toHaveTextContent(/Default, from the Grid/);
  });
});

describe('a Layout field in the settings', () => {
  const renderBlock = (properties: object, node: object) => {
    const plugin = createSlatePlugin({
      key: 'own_layout',
      node: { isElement: true },
      options: {
        schema: {
          title: 'Own layout',
          fieldsets: [
            {
              id: 'default',
              title: 'Default',
              fields: Object.keys(properties),
            },
          ],
          properties,
          required: [],
        },
      },
    });
    let editor: any;
    const { getByTestId } = render(
      <PlateEditor
        editorConfig={{
          plugins: [...BaseBasicBlocksKit, ...BaseStyleFieldsKit, plugin],
        }}
        value={
          [{ type: 'own_layout', ...node, children: [{ text: '' }] }] as any
        }
        onChange={() => {}}
      >
        <Capture onEditor={(ed) => (editor = ed)} />
        <InnerLayoutAndAppearance path={[0]} />
      </PlateEditor>,
    );
    const choose = (name: string) =>
      act(async () => {
        fireEvent.click(
          within(getByTestId('inner')).getByRole('radio', { name }),
        );
      });
    return { editor, choose, inner: within(getByTestId('inner')) };
  };
  const align = {
    title: 'Alignment',
    default: 'left',
    actions: ['left', 'right', 'center'],
  };

  it('applies its side effects in the same change', async () => {
    const calls: unknown[][] = [];
    const { editor, choose } = renderBlock(
      {
        align: {
          ...align,
          onChangeSideEffects: (value: string, data: object) => {
            calls.push([value, data]);
            return { size: 'm', 'options.floated': true };
          },
        },
      },
      { size: 'l' },
    );
    await choose('Right');
    expect(calls).toEqual([
      ['right', expect.objectContaining({ align: 'right', size: 'l' })],
    ]);
    expect(editor.children[0]).toMatchObject({
      align: 'right',
      size: 'm',
      options: { floated: true },
    });
    await act(async () => editor.tf.undo());
    expect(editor.children[0].size).toBe('l');
    expect(editor.children[0].align).not.toBe('right');
  });

  it('has the size after the width and the alignment', async () => {
    const { editor, choose, inner } = renderBlock(
      {
        size: {
          title: 'Image size',
          widget: 'size',
          default: 'l',
          actions: ['s', 'l', 'xl'],
          actionsInfoMap: { xl: ['XL', 'Extra large'] },
        },
        align,
        blockWidth: { title: 'Block width', widget: 'width' },
      },
      {},
    );
    expect(
      inner
        .getAllByRole('radiogroup')
        .map((group) => group.getAttribute('aria-labelledby'))
        .map((id) => document.getElementById(id!)?.textContent)
        .slice(0, 3),
    ).toEqual(['Block width', 'Alignment', 'Image size']);
    expect(inner.getByRole('radio', { name: 'Large' })).toBeChecked();
    await choose('Extra large');
    expect(editor.children[0].size).toBe('xl');
  });

  it('shows a controlled value, and can be disabled', () => {
    const { inner } = renderBlock(
      { align: { ...align, value: 'center', isDisabled: true } },
      { align: 'left' },
    );
    expect(inner.getByRole('radio', { name: 'Center' })).toBeChecked();
    expect(inner.getByRole('radio', { name: 'Center' })).toBeDisabled();
  });

  it("reads and changes the value in Volto's styles", async () => {
    const { editor, choose, inner } = renderBlock(
      { align: { ...align, styleField: true } },
      { styles: { align: 'right', other: 'x' } },
    );
    expect(inner.getByRole('radio', { name: 'Right' })).toBeChecked();
    await choose('Left');
    expect(editor.children[0].styles).toEqual({ align: 'left', other: 'x' });
    expect(editor.children[0]).not.toHaveProperty('align');
  });

  it("follows the style field's path", async () => {
    const { editor, choose, inner } = renderBlock(
      { align: { ...align, styleField: { path: 'look.align' } } },
      { look: { align: 'center' } },
    );
    expect(inner.getByRole('radio', { name: 'Center' })).toBeChecked();
    await choose('Right');
    expect(editor.children[0].look).toEqual({ align: 'right' });
  });
});

describe('the Theme button of the toolbar', () => {
  const renderToolbar = async (
    value: object[],
    path: number[],
    focus = path,
    focusOffset = 0,
  ) => {
    const view = renderInEditor(
      value,
      <Toolbar>
        <BlockThemeToolbarButton />
      </Toolbar>,
    );
    await act(async () =>
      view.editor.tf.select({
        anchor: { path, offset: 0 },
        focus: { path: focus, offset: focusOffset },
      }),
    );
    return view;
  };
  const button = () => screen.getByLabelText(/^Theme: /);
  const open = () =>
    act(async () => {
      fireEvent.keyDown(button(), { key: 'Enter' });
    });
  const choose = async (name: string) => {
    await open();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemradio', { name }));
    });
    // Its closing may take another tick: opening it before then closes it.
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  };
  const storedThemes = (editor: any) =>
    editor.children.map((node: any) => node.theme);

  it("shows the current theme's colors and name", async () => {
    await renderToolbar([p('A')], [0, 0]);
    expect(button()).toHaveTextContent('Default');
    await choose('Grey');
    expect(button()).toHaveTextContent('Grey');
    expect(button()).toHaveAccessibleName('Theme: Grey');
    expect(
      button().querySelector('[data-block-theme-swatch="grey"]'),
    ).toBeTruthy();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('lists the themes, without the previews of the settings', async () => {
    await renderToolbar([{ ...p('A'), theme: 'grey' }], [0, 0]);
    await open();
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((item) => item.textContent)).toEqual([
      'AaDefault',
      'AaGrey',
    ]);
    expect(screen.getByRole('menuitemradio', { name: 'Grey' })).toBeChecked();
    fireEvent.pointerMove(items[0]!);
    expect(document.querySelector('[data-block-theme-preview]')).toBeNull();
    expect(screen.queryByText('Reset to default')).toBeNull();
  });

  it('removes the stored theme when the default is chosen', async () => {
    const { editor } = await renderToolbar([p('A')], [0, 0]);
    await choose('Grey');
    expect(editor.children[0].theme).toBe('grey');
    await choose('Default');
    expect(editor.children[0]).not.toHaveProperty('theme');
  });

  it('sets the theme of every selected block, in one step', async () => {
    const { editor } = await renderToolbar(
      [p('A'), { ...p('B'), theme: 'grey' }, p('C'), p('D')],
      [0, 0],
      [2, 0],
      1,
    );
    expect(button()).toHaveTextContent('Mixed');
    await open();
    for (const item of screen.getAllByRole('menuitemradio')) {
      expect(item).not.toBeChecked();
    }
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Grey' }));
    });
    expect(storedThemes(editor)).toEqual(['grey', 'grey', 'grey', undefined]);
    expect(button()).toHaveTextContent('Grey');
    await act(async () => editor.tf.undo());
    expect(storedThemes(editor)).toEqual([
      undefined,
      'grey',
      undefined,
      undefined,
    ]);
  });

  it('leaves out the block after a triple click', async () => {
    const { editor } = await renderToolbar([p('A'), p('B')], [0, 0], [1, 0]);
    await choose('Grey');
    expect(storedThemes(editor)).toEqual(['grey', undefined]);
  });

  it('is not offered inside a grid', async () => {
    await renderToolbar([grid, p('')], [0, 0, 0, 0]);
    expect(screen.queryByLabelText(/^Theme/)).toBeNull();
  });

  it('follows its block when one is inserted above it', async () => {
    const { editor } = await renderToolbar([p('A')], [0, 0]);
    await act(async () => editor.tf.insertNodes(p('Above'), { at: [0] }));
    await choose('Grey');
    expect(editor.children[0]).not.toHaveProperty('theme');
    expect(editor.children[1].theme).toBe('grey');
  });

  it('says when the stored theme no longer exists', async () => {
    const { editor } = await renderToolbar(
      [{ ...p('A'), theme: 'neon' }],
      [0, 0],
    );
    await open();
    expect(
      screen.getByText(/The theme “neon” doesn't exist anymore/),
    ).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Default' }));
    });
    expect(editor.children[0]).not.toHaveProperty('theme');
  });
});
