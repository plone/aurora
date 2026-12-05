import config from '@plone/registry';
import type { StyleDefinition } from '@plone/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { act, fireEvent, render, within } from '@testing-library/react';
import { useEditorRef } from 'platejs/react';

import { PlateEditor } from '../editor';
import { AccordionKit } from '../editor/plugins/accordion/accordion-kit';
import { BaseBasicBlocksKit } from '../editor/plugins/basic-blocks-base-kit';
import { setSettingsTarget } from '../editor/plugins/block-settings';
import { GridKit } from '../editor/plugins/grid/grid-kit';
import { BaseStyleFieldsKit } from '../editor/plugins/style-fields-base-kit';
import { BlockThemePicker } from './block-theme-picker';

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
