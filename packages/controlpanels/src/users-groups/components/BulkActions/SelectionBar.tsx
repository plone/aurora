import type { ReactNode } from 'react';
import { Button, Toolbar } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';

/**
 * What can be done with the selected rows. Always there, so selecting one
 * doesn't move the list. Escape clears the selection.
 */
export function SelectionBar({
  count,
  idle,
  isNarrow,
  onClear,
  children,
}: {
  count: number;
  /** What to say with nothing selected. */
  idle: string;
  /** On a small screen it stays at the bottom, below the cards. */
  isNarrow?: boolean;
  onClear: () => void;
  /** The actions. */
  children: ReactNode;
}) {
  const t = useTranslate();
  const isActive = count > 0;
  return (
    <Toolbar
      aria-label={t(messages.bulkSelection)}
      className={`
        box-border flex min-h-12 w-full flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm
        ${isActive ? 'bg-quanta-denim text-quanta-air' : 'bg-quanta-snow text-quanta-pigeon'}
        ${
          isNarrow
            ? `
              sticky bottom-(--users-groups-bottom,0.5rem) z-10 order-last
              [&_button]:min-h-11
            `
            : ''
        }
      `}
    >
      <span role="status">
        {isActive ? t(messages.bulkSelected, { number: count }) : idle}
      </span>
      {isActive && (
        <>
          {children}
          <Button size="S" onPress={onClear}>
            {t(messages.bulkClear)}
          </Button>
        </>
      )}
    </Toolbar>
  );
}
