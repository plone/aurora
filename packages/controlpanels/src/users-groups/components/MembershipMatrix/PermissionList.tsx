import { useId, useState, type ReactNode } from 'react';
import { Button, Spinner, Switch } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import { LockedReason } from '../LockedReason/LockedReason';
import type { PermissionGridProps } from './PermissionGrid';

/**
 * The matrix on a small screen, where a grid doesn't fit: choose a user, then
 * switch their groups on and off.
 */
export function PermissionList({
  label,
  rows,
  columns,
  cells,
  onToggle,
  empty,
}: Pick<
  PermissionGridProps,
  'label' | 'rows' | 'columns' | 'cells' | 'onToggle'
> & { empty: ReactNode }) {
  const t = useTranslate();
  const id = useId();
  const [chosen, setChosen] = useState<string>();
  const y = rows.findIndex((row) => row.id === chosen);
  if (!rows.length) return <>{empty}</>;

  if (y < 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-sm text-quanta-iron">
          {t(messages.matrixChooseUser)}
        </p>
        <ul
          aria-label={t(messages.sectionUsers)}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {rows.map((row) => (
            <li key={row.id}>
              <Button
                accent
                className="min-h-11 w-full justify-start text-start"
                onPress={() => setChosen(row.id)}
              >
                {row.title}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const row = rows[y];
  return (
    <div className="flex flex-col gap-3">
      <Button
        // The focus was on the user's own button, which is gone.
        autoFocus
        className="min-h-11 self-start"
        onPress={() => setChosen(undefined)}
      >
        {t(messages.matrixChooseOther)}
      </Button>
      <h2 className="m-0 text-base font-semibold">{row.title}</h2>
      <ul
        aria-label={`${label}, ${row.title}`}
        className="m-0 flex list-none flex-col p-0"
      >
        {columns.map((column, x) => {
          const { isChecked, isLocked, status, note } = cells[y][x];
          const noteId = `${id}-${x}`;
          const isSaving = status === 'saving';
          return (
            <li
              key={column.id}
              className={`
                flex flex-col gap-1 border-0 border-b border-solid border-quanta-smoke py-1.5
              `}
            >
              <span className="flex items-center justify-between gap-3">
                <Switch
                  className="min-h-11"
                  isSelected={isChecked}
                  isDisabled={isLocked}
                  // Not disabled: it would lose the focus.
                  isReadOnly={isSaving}
                  aria-describedby={note ? noteId : undefined}
                  onChange={(isOn) => onToggle(row.id, column.id, isOn)}
                >
                  <span className="text-quanta-space">{column.title}</span>
                </Switch>
                {isSaving && <Spinner size="xs" isDecorative />}
              </span>
              {note &&
                (isLocked ? (
                  <LockedReason id={noteId}>{note}</LockedReason>
                ) : (
                  <p
                    id={noteId}
                    className={`
                      m-0 text-xs
                      ${status === 'failed' ? 'text-quanta-candy' : 'text-quanta-iron'}
                    `}
                  >
                    {note}
                  </p>
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
