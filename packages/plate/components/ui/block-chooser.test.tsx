import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import config from '@plone/registry';
import { Plate, createPlateEditor } from 'platejs/react';

import { GridKit } from '../editor/plugins/grid/grid-kit';
import { createSlashKit } from '../editor/plugins/slash-kit';
import type { SlashMenuConfig } from '../editor/plugins/slash-menu';
import { BlockChooser } from './block-chooser';

const block = (id: string, extra = {}) => ({ id, title: id, ...extra });

const renderChooser = (menu?: SlashMenuConfig) => {
  const editor = createPlateEditor({
    plugins: [...GridKit, ...createSlashKit({ menu })],
    value: [{ type: 'p', children: [{ text: 'Text' }] }],
  });
  render(
    <Plate editor={editor}>
      <BlockChooser
        editor={editor}
        path={[0]}
        onChoose={() => {}}
        onClose={() => {}}
      />
    </Plate>,
  );
};

/** The headings of the groups, each with its blocks. */
const groups = () =>
  screen.getAllByRole('group').map((group) => {
    const heading = document.getElementById(
      group.getAttribute('aria-labelledby')!,
    );
    return [
      heading?.textContent,
      within(group)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ] as const;
  });

describe('BlockChooser', () => {
  const { blocksConfig } = config.blocks;

  beforeEach(() => {
    Element.prototype.scrollIntoView ??= vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    config.blocks.blocksConfig = {
      video: block('video'),
      image: block('image', { mostUsed: true }),
    } as any;
  });

  afterEach(() => {
    config.blocks.blocksConfig = blocksConfig;
    vi.unstubAllGlobals();
  });

  it('offers the most used blocks, the Plone blocks, and the text last', () => {
    renderChooser();
    const [mostUsed, blocks, ...others] = groups();

    // Each block is only once in the list.
    expect(mostUsed).toEqual(['Most used', ['Text', 'image', 'Grid']]);
    expect(blocks).toEqual(['Blocks', ['video']]);
    expect(others.map(([heading]) => heading)).toEqual([
      'Layout',
      'Text blocks',
    ]);
  });

  it('takes the most used blocks from the menu configuration', () => {
    renderChooser({
      extendGroups: (all) =>
        all.map((group) => ({
          ...group,
          items: group.items.map((item) => ({
            ...item,
            mostUsed: item.value === 'table',
          })),
        })),
    });

    expect(groups()[0]).toEqual(['Most used', ['Table']]);
  });

  it('shows the matches in one list while filtering', () => {
    renderChooser();
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'image' },
    });

    expect(groups()).toEqual([['Matching blocks', ['image']]]);
  });
});
