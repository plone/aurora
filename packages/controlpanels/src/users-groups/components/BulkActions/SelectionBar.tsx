import type { ReactNode } from 'react';
import { Button, Toolbar } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';

/** What can be done with the selected rows. Shown while there are any. */
export function SelectionBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  /** The actions. */
  children: ReactNode;
}) {
  const t = useTranslate();
  if (count === 0) return null;
  return (
    <Toolbar
      aria-label={t(messages.bulkSelection)}
      className={`
        flex flex-wrap items-center gap-3 rounded-md bg-quanta-denim px-3 py-2 text-sm
        text-quanta-air
      `}
    >
      <span>{t(messages.bulkSelected, { number: count })}</span>
      {children}
      <Button size="S" onPress={onClear}>
        {t(messages.bulkClear)}
      </Button>
    </Toolbar>
  );
}
