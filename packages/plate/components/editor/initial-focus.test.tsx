import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { useEditorSelector } from 'platejs/react';
import { PlateEditor } from './index';
import { BaseBasicBlocksKit } from './plugins/basic-blocks-base-kit';

/** Shows the path of the block the cursor is in, so the test can read it. */
function CursorPath() {
  const selection = useEditorSelector((ed) => ed.selection, []);
  const path = selection ? selection.anchor.path.slice(0, -1) : [];
  return <output data-testid="cursor">{JSON.stringify(path)}</output>;
}

const value = [
  { type: 'title', children: [{ text: 'Title' }] },
  { type: 'p', children: [{ text: 'First paragraph' }] },
  { type: 'p', children: [{ text: 'Second paragraph' }] },
];

const renderEditor = (initialFocusPath?: number[]) =>
  render(
    <PlateEditor
      editorConfig={{ plugins: [...BaseBasicBlocksKit] }}
      value={value as any}
      initialFocusPath={initialFocusPath}
      onChange={() => {}}
    >
      <CursorPath />
    </PlateEditor>,
  );

describe('PlateEditor initialFocusPath', () => {
  it('places the cursor in the node at the path, when the editor is created', async () => {
    const { getByTestId } = renderEditor([2]);

    await waitFor(() => expect(getByTestId('cursor').textContent).toBe('[2]'));
  });

  it('does not move the cursor to a block without a path', async () => {
    const { getByTestId } = renderEditor(undefined);

    await waitFor(() => expect(getByTestId('cursor')).toBeTruthy());
    expect(getByTestId('cursor').textContent).not.toBe('[2]');
  });
});
