import { useDragAndDrop } from 'react-aria-components';
import { dropIndex } from './objectList';

const DRAG_TYPE = 'application/x-plone-object-list-item';

/** Reorders the rows of a list by dragging, also with the keyboard. */
export function useItemReorder({
  keys,
  titleAt,
  isDisabled,
  onMove,
}: {
  /** The key of each row, in their order. */
  keys: string[];
  titleAt: (index: number) => string;
  isDisabled: boolean;
  onMove: (from: number, to: number) => void;
}) {
  return useDragAndDrop({
    isDisabled,
    getItems: (dragged) =>
      [...dragged].map((key) => ({
        [DRAG_TYPE]: String(key),
        'text/plain': titleAt(keys.indexOf(String(key))),
      })),
    acceptedDragTypes: [DRAG_TYPE],
    onReorder: (event) => {
      const moved = [...event.keys][0];
      const from = keys.indexOf(String(moved));
      const target = keys.indexOf(String(event.target.key));
      if (from < 0 || target < 0) return;
      const to = dropIndex(from, target, event.target.dropPosition);
      if (to !== from) onMove(from, to);
    },
  });
}
