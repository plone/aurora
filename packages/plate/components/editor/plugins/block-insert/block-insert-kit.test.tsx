import { act, render, screen } from '@testing-library/react';
import { Plate, PlateContent, createPlateEditor } from 'platejs/react';
import { describe, expect, it } from 'vitest';

import { BasicBlocksKit } from '../basic-blocks-kit';
import { GridKit } from '../grid/grid-kit';
import { BlockInsertKit } from './block-insert-kit';

const p = (text: string) => ({ type: 'p', children: [{ text }] });
const column = (id: string, ...children: unknown[]) => ({
  type: 'grid_column',
  id,
  size: 1,
  children,
});

describe('insert points', () => {
  it('follow the blocks of a grid when a block goes in above it', async () => {
    const editor = createPlateEditor({
      plugins: [...BasicBlocksKit, ...GridKit, ...BlockInsertKit],
      value: [
        p('First'),
        {
          type: 'grid',
          id: 'grid',
          children: [
            column('left', p('One'), p('Two')),
            column('right', p('Right')),
          ],
        },
      ] as any,
    });
    render(
      <Plate editor={editor}>
        <PlateContent />
      </Plate>,
    );
    const inColumns = () =>
      screen.getAllByRole('button', {
        name: 'Add a block at the end of the column',
      });
    expect(inColumns()).toHaveLength(2);

    // The editor tells its components in a microtask.
    await act(async () => {
      editor.tf.insertNodes(p('Above') as any, { at: [1] });
    });

    expect(inColumns()).toHaveLength(2);
    expect(
      screen.getAllByRole('button', { name: /^Insert a block between/ }),
    ).toHaveLength(3);
  });
});
