import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createEvent, fireEvent, render } from '@testing-library/react';
import type { TElement } from 'platejs';
import { NodeApi } from 'platejs';
import { useEditorRef } from 'platejs/react';

import { PlateEditor } from '../editor';
import { BasicBlocksKit } from '../editor/plugins/basic-blocks-kit';
import { getWrappedBlockAttributes } from '../editor/plugins/block-anatomy-plugin';
import { BlockSelectionKit } from '../editor/plugins/block-selection-kit';
import { ColumnKit } from '../editor/plugins/column-kit';
import { DndKit } from '../editor/plugins/dnd-kit';
import { TableKit } from '../editor/plugins/table-kit';

const p = (text: string) => ({ type: 'p', id: text, children: [{ text }] });
const row = (id: string, ...texts: string[]) => ({
  type: 'tr',
  id,
  children: texts.map((text) => ({
    type: 'td',
    id: `cell-${text}`,
    children: [p(text)],
  })),
});

const VALUE = [
  p('one'),
  { type: 'table', id: 'table', children: [row('r1', 'a', 'b')] },
  {
    type: 'column_group',
    id: 'columns',
    children: [
      {
        type: 'column',
        id: 'left',
        width: '50%',
        children: [p('in column'), p('below')],
      },
      { type: 'column', id: 'right', width: '50%', children: [p('right')] },
    ],
  },
  p('last'),
];

function Capture({ onEditor }: { onEditor: (editor: any) => void }) {
  onEditor(useEditorRef());
  return null;
}

const renderEditor = async (value: object[] = VALUE) => {
  let editor: any;
  const view = render(
    <PlateEditor
      editorConfig={{
        plugins: [
          ...BasicBlocksKit,
          ...TableKit,
          ...ColumnKit,
          ...BlockSelectionKit,
          ...DndKit,
        ],
      }}
      value={value as any}
      onChange={() => {}}
    >
      <Capture onEditor={(instance) => (editor = instance)} />
    </PlateEditor>,
  );
  await act(async () => {});

  /** The block's own wrapper, its handle and its drop target. */
  const partsOf = (id: string) => {
    const node = editor.api.node({ at: [], id })[0] as TElement;
    const target = (
      editor.api.toDOMNode(node) as HTMLElement
    ).closest<HTMLElement>('.slate-blockWrapper')!;
    const handle = target.parentElement!.querySelector<HTMLElement>(
      ':scope > .slate-gutterLeft .slate-blockToolbar button',
    );
    return { handle, target };
  };

  /** Drags a block by its handle to the lower half of another one. */
  const drag = async (from: string, to: string) => {
    const dataTransfer = {
      dropEffect: 'move',
      effectAllowed: 'all',
      files: [],
      getData: () => '',
      items: [],
      setData: () => {},
      setDragImage: () => {},
      types: [],
    };
    const { handle } = partsOf(from);
    const { target } = partsOf(to);
    const dispatch = (
      type: 'dragEnd' | 'dragEnter' | 'dragOver' | 'dragStart' | 'drop',
      element: HTMLElement,
    ) =>
      act(async () => {
        const event = createEvent[type](element, { dataTransfer });
        // jsdom has no layout: every box is at 0, so this is below its middle.
        Object.defineProperties(event, {
          clientX: { value: 5 },
          clientY: { value: 5 },
        });
        fireEvent(element, event);
        // The backend starts the drag, and hovers, in the next tasks.
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
    await dispatch('dragStart', handle!);
    await dispatch('dragEnter', target);
    await dispatch('dragOver', target);
    const lines = [...document.querySelectorAll('.slate-dropLine')].map(
      (line) => line.closest('.slate-blockWrapper'),
    );
    await dispatch('drop', target);
    await dispatch('dragEnd', handle!);
    return { lineAtTarget: lines.length === 1 && lines[0] === target };
  };

  const texts = (path: number[]) =>
    (NodeApi.get(editor, path) as TElement).children.map((child) =>
      NodeApi.string(child),
    );

  return { ...view, drag, partsOf, texts };
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the wrapper of a block', () => {
  const WITH_LIST = [
    ...VALUE,
    { type: 'h2', id: 'heading', children: [{ text: 'heading' }] },
    { ...p('item'), listStyleType: 'disc', indent: 1 },
  ];

  it('says the type of the block in it', async () => {
    const { partsOf } = await renderEditor(WITH_LIST);
    const wrapped = (id: string) => {
      const outer = partsOf(id).target.parentElement!;
      return [
        outer.getAttribute('data-wrapped-block-type'),
        outer.getAttribute('data-wrapped-list-style-type'),
      ];
    };
    expect(wrapped('one')).toEqual(['p', null]);
    expect(wrapped('heading')).toEqual(['h2', null]);
    expect(wrapped('item')).toEqual(['p', 'disc']);
    expect(wrapped('table')).toEqual(['table', null]);
    expect(wrapped('in column')).toEqual(['p', null]);
    // The wrapper in a table cell, which is only a drop target.
    expect(wrapped('a')).toEqual(['p', null]);
  });

  it('lets a rule find a block by the one before it without `:has()`', async () => {
    const { container, partsOf } = await renderEditor(WITH_LIST);
    expect(
      container.querySelector(
        '[data-wrapped-block-type="h2"] + [data-wrapped-list-style-type] > .slate-blockWrapper > *',
      ),
    ).toBe(partsOf('item').target.firstElementChild);
  });

  it('says the type of a Plone block', () => {
    expect(
      getWrappedBlockAttributes({
        type: 'ploneBlock',
        '@type': 'teaser',
        children: [{ text: '' }],
      }),
    ).toEqual({
      'data-wrapped-block-type': 'teaser',
      'data-wrapped-list-style-type': undefined,
    });
  });
});

describe('the draggable blocks', () => {
  it('have a handle at the top level and in a column, not in a table cell', async () => {
    const { container, partsOf } = await renderEditor();
    for (const id of ['one', 'table', 'in column', 'last']) {
      expect(partsOf(id).handle, id).not.toBeNull();
    }
    expect(partsOf('a').handle).toBeNull();
    expect(container.querySelector('td .slate-blockToolbar')).toBeNull();
    // Nor the rest that only dragging needs: a large table has many cells.
    expect(partsOf('a').target.parentElement!.children).toHaveLength(1);
  });

  it('can be dropped in a table cell', async () => {
    const { drag, texts } = await renderEditor();
    const { lineAtTarget } = await drag('last', 'b');
    expect(lineAtTarget).toBe(true);
    expect(texts([1, 0, 1])).toEqual(['b', 'last']);
    expect(texts([])).not.toContain('last');
  });

  it('can be dropped next to a table, and a table next to them', async () => {
    const { drag, texts } = await renderEditor();
    await drag('one', 'table');
    expect(texts([]).slice(0, 2)).toEqual(['ab', 'one']);
    await drag('table', 'last');
    expect(texts([]).filter(Boolean)).toEqual([
      'one',
      'in columnbelowright',
      'last',
      'ab',
    ]);
  });

  it('can be dragged out of a column', async () => {
    const { drag, texts } = await renderEditor();
    await drag('in column', 'last');
    expect(texts([2, 0])).toEqual(['below']);
    expect(texts([]).filter(Boolean).slice(-2)).toEqual(['last', 'in column']);
  });
});
