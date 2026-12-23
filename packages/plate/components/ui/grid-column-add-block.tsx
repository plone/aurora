import { PlusIcon } from 'lucide-react';
import { useEditorRef } from 'platejs/react';

import {
  findGridNodePath,
  getColumnEntry,
} from '../editor/plugins/grid/editor-transforms';
import type { TGridColumnElement } from '../editor/plugins/grid/types';
import { setTextColumn } from '../editor/plugins/grid/unset-column';
import { getBlocksParentContent } from '../editor/plugins/containers';
import { useTranslation } from '../editor/plugins/i18n';
import { InsertPoint } from './insert-point';

/**
 * Covers a column without a block, in grids with `singleBlock`: a big + in the
 * middle opens the block chooser, and the chosen block, or text, takes the
 * column.
 */
export function GridColumnAddBlock({
  element,
  position,
}: {
  element: TGridColumnElement;
  position: string;
}) {
  const editor = useEditorRef();
  const { t } = useTranslation();
  const label = t('plate.grid.addBlock', {
    defaultValue: 'Add a block to column {{position}}',
    position,
  });

  return (
    // The button does the work, a click next to it only moves the caret
    <div
      role="presentation"
      contentEditable={false}
      data-grid-placeholder
      className={`
        absolute inset-x-3.5 top-9 bottom-3.5 flex items-center justify-center rounded-md
        bg-quanta-snow select-none
      `}
      onMouseDown={(event) => {
        // The focus stays where it is, and the caret goes to the column.
        event.preventDefault();
        const path = findGridNodePath(editor, element);
        if (!path) return;
        editor.tf.select(editor.api.start(path));
        editor.tf.focus();
      }}
    >
      <InsertPoint
        label={label}
        getTarget={() => {
          const path = findGridNodePath(editor, element);
          return path && { at: [...path, 0], replace: true };
        }}
        onInserted={() => {
          // Text starts as an empty line, like a column without a block.
          const column = getColumnEntry(editor)?.[0];
          if (
            column &&
            getBlocksParentContent(editor, column.children) === 'empty'
          ) {
            setTextColumn(editor, column.id as string);
          }
        }}
        button={
          <button
            type="button"
            data-grid-add-block
            aria-label={label}
            className={`
              flex size-14 cursor-pointer items-center justify-center rounded-full border-2
              border-quanta-sapphire bg-background text-quanta-sapphire transition-colors
              outline-none
              hover:bg-quanta-sapphire hover:text-white
              focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
              data-[state=open]:bg-quanta-sapphire data-[state=open]:text-white
              motion-reduce:transition-none
            `}
            onMouseDown={(event) => event.preventDefault()}
          >
            <PlusIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
          </button>
        }
      />
    </div>
  );
}
