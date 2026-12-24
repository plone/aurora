import type { ReactNode } from 'react';
import { Spinner } from '@plone/quanta';
import { LockIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { messages } from '../../messages';
import { CellBox } from './CellBox';

const MEMBERSHIPS: Array<[ReactNode, Message]> = [
  [<CellBox key="on" state="on" />, messages.matrixLegendMember],
  [<CellBox key="off" state="off" />, messages.matrixLegendNotMember],
  [<CellBox key="in" state="inherited" />, messages.matrixLegendNested],
  [
    <span key="lock" className="flex items-center gap-1">
      <CellBox state="lockedOff" />
      <LockIcon aria-hidden className="size-3.5" />
    </span>,
    messages.matrixLegendLocked,
  ],
  [
    <Spinner key="saving" size="xs" isDecorative />,
    messages.matrixLegendSaving,
  ],
  [<CellBox key="failed" state="failedOff" />, messages.matrixLegendFailed],
];

const ROLES: Array<[ReactNode, Message]> = [
  [<CellBox key="on" state="lockedOn" />, messages.matrixLegendDirect],
  [<CellBox key="in" state="inherited" />, messages.matrixLegendInherited],
  [<CellBox key="off" state="lockedOff" />, messages.matrixLegendNotAssigned],
];

/** What the boxes of the matrix mean. */
export function Legend({ mode }: { mode: 'groups' | 'roles' }) {
  const t = useTranslate();
  return (
    <ul
      aria-label={t(messages.matrixLegend)}
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-xs text-quanta-iron"
    >
      {(mode === 'roles' ? ROLES : MEMBERSHIPS).map(([box, message]) => (
        <li key={message.id} className="flex items-center gap-2">
          {box}
          {t(message)}
        </li>
      ))}
    </ul>
  );
}
