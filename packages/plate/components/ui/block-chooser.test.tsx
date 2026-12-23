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
  const { blocksConfig, blocksOrder } = config.blocks;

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
    config.blocks.blocksOrder = ['p', 'image', 'grid'];
  });

  afterEach(() => {
    config.blocks.blocksConfig = blocksConfig;
    config.blocks.blocksOrder = blocksOrder;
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

  it('sorts each section as `config.blocks.blocksOrder`', () => {
    config.blocks.blocksConfig = {
      video: block('video'),
      custom: block('custom'),
      image: block('image', { mostUsed: true }),
      maps: block('maps'),
    } as any;
    config.blocks.blocksOrder = ['grid', 'image', 'p', 'maps', 'h3'];
    renderChooser();
    const [mostUsed, blocks, , text] = groups();

    expect(mostUsed[1]).toEqual(['Grid', 'image', 'Text']);
    // The ones it doesn't list go last, in the order they had.
    expect(blocks[1]).toEqual(['maps', 'video', 'custom']);
    expect(text[1].slice(0, 3)).toEqual([
      'Heading 3',
      'Heading 2',
      'Heading 4',
    ]);
  });

  it('goes through every block with the arrow keys, and skips none', () => {
    renderChooser();
    const input = screen.getByRole('combobox');
    const options = screen.getAllByRole('option');
    const highlighted = () =>
      options.findIndex((option) => option.dataset.selected === 'true');
    const press = (key: string) => {
      fireEvent.keyDown(input, { key });
      return highlighted();
    };

    expect(highlighted()).toBe(0);
    const seen = options.slice(1).map(() => press('ArrowDown'));
    expect(seen).toEqual(options.slice(1).map((_, index) => index + 1));
    // It stops at the end.
    expect(press('ArrowDown')).toBe(options.length - 1);
    expect(press('ArrowUp')).toBe(options.length - 2);
    expect(press('ArrowRight')).toBe(options.length - 1);
    expect(press('ArrowLeft')).toBe(options.length - 2);
  });

  it('leaves left and right to the text of the filter', () => {
    renderChooser();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'heading' } });
    const highlighted = () =>
      screen
        .getAllByRole('option')
        .find((option) => option.dataset.selected === 'true')?.textContent;

    expect(highlighted()).toBe('Heading 2');
    // `fireEvent` returns false when the key's default is prevented.
    expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(true);
    expect(highlighted()).toBe('Heading 2');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(highlighted()).toBe('Heading 3');
  });

  it('shows the matches in one list while filtering', () => {
    renderChooser();
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'image' },
    });

    expect(groups()).toEqual([['Matching blocks', ['image']]]);
  });
});
