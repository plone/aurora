import { useState } from 'react';
import type { Selection } from 'react-aria-components';

/**
 * The selected rows, among the ones listed: what a search or filter hides is
 * never changed. "Select all" means the rows listed at that moment, not the
 * ones loaded later.
 */
export function useSelection<T extends { id: string }>(
  items: readonly T[],
  canSelect: (item: T) => boolean = () => true,
) {
  const [keys, setKeys] = useState<ReadonlySet<string>>(new Set());
  const selected = items.filter((item) => keys.has(item.id));
  return {
    selected,
    keys: new Set(selected.map(({ id }) => id)),
    onChange: (selection: Selection) =>
      setKeys(
        new Set(
          selection === 'all'
            ? items.filter(canSelect).map(({ id }) => id)
            : [...selection].map(String),
        ),
      ),
    toggle: (id: string, isSelected: boolean) =>
      setKeys((current) => {
        const next = new Set(current);
        if (isSelected) next.add(id);
        else next.delete(id);
        return next;
      }),
    select: (ids: readonly string[]) => setKeys(new Set(ids)),
  };
}
