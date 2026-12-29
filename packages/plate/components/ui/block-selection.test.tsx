import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { DndPlugin } from '@platejs/dnd';
import { BlockSelectionPlugin } from '@platejs/selection/react';
import { useEditorRef } from 'platejs/react';

import { PlateEditor } from '../editor';
import { BasicBlocksKit } from '../editor/plugins/basic-blocks-kit';
import { BlockSelectionKit } from '../editor/plugins/block-selection-kit';
import { DndKit } from '../editor/plugins/dnd-kit';

const p = (text: string) => ({ type: 'p', id: text, children: [{ text }] });

function Capture({ onEditor }: { onEditor: (editor: any) => void }) {
  onEditor(useEditorRef());
  return null;
}

const renderEditor = async (plugins: any[]) => {
  let editor: any;
  const view = render(
    <PlateEditor
      editorConfig={{
        plugins: [...BasicBlocksKit, ...BlockSelectionKit, ...plugins],
      }}
      value={[p('one'), p('two'), p('three')] as any}
      onChange={() => {}}
    >
      <Capture onEditor={(instance) => (editor = instance)} />
    </PlateEditor>,
  );
  await act(async () => {});
  const select = (...ids: string[]) =>
    act(async () => {
      editor.getApi(BlockSelectionPlugin).blockSelection.set(ids);
    });
  const selections = () => [
    ...view.container.querySelectorAll('[data-slot="block-selection"]'),
  ];
  return { ...view, editor, select, selections };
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

describe('the selection of a block', () => {
  it('shows on the selected blocks without drag and drop', async () => {
    const { select, selections } = await renderEditor([]);
    expect(selections()).toHaveLength(0);
    await select('one', 'three');
    expect(selections()).toHaveLength(2);
    for (const selection of selections()) {
      expect(selection).toHaveClass('opacity-100');
    }
  });

  it('does not read the options of drag and drop when the editor has none', async () => {
    const { editor, select } = await renderEditor([]);
    expect(editor.plugins[DndPlugin.key]).toBeUndefined();
    // Plate builds a plugin that the editor does not have each time it is
    // asked for.
    const getPlugin = vi.spyOn(editor, 'getPlugin');
    await select('one', 'two');
    await select('three');
    await select();
    expect(
      getPlugin.mock.calls.filter(
        ([plugin]) => (plugin as { key?: string })?.key === DndPlugin.key,
      ),
    ).toHaveLength(0);
  });

  it('fades while blocks are dragged', async () => {
    const { editor, select, selections } = await renderEditor(DndKit);
    await select('two');
    expect(selections()).toHaveLength(1);
    expect(selections()[0]).toHaveClass('opacity-100');

    await act(async () => {
      editor.setOption(DndPlugin, 'isDragging', true);
    });
    expect(selections()[0]).toHaveClass('opacity-0');

    await act(async () => {
      editor.setOption(DndPlugin, 'isDragging', false);
    });
    expect(selections()[0]).toHaveClass('opacity-100');
  });
});
