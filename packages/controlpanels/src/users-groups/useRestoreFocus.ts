import type { RefObject } from 'react';

/**
 * Keeps the focus in a list when a sheet or dialog over it closes. React Aria
 * gives it back to the row it was opened from. When there is none (the sheet
 * was opened by its URL, or the item was deleted) it goes to the item's row,
 * or to the list if that's gone.
 */
export function useRestoreFocus(
  list: RefObject<HTMLElement | null>,
  hrefOf: (id: string) => string,
): (id: string) => void {
  return (id) => {
    setTimeout(() => {
      const { activeElement } = document;
      if (activeElement && activeElement !== document.body) return;
      const item = [
        ...(list.current?.querySelectorAll<HTMLElement>(
          '[role="row"][data-key], a[href]',
        ) ?? []),
      ].find(
        (element) =>
          element.dataset.key === id ||
          element.getAttribute('href') === hrefOf(id),
      );
      (item ?? list.current)?.focus();
    }, 50);
  };
}
