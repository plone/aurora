import type { Message } from '../../provider/messages';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { messages } from '../messages';
import type { RuleStatus } from '../status';

const LABELS: Record<RuleStatus, Message> = {
  off: messages.statusOff,
  noPlace: messages.statusNoPlace,
  noActions: messages.statusNoActions,
  paused: messages.statusPaused,
  running: messages.statusRunning,
};

const STYLES: Record<RuleStatus, string> = {
  off: 'bg-quanta-snow text-quanta-iron',
  noPlace: 'bg-quanta-cream text-quanta-bronze',
  noActions: 'bg-quanta-cream text-quanta-bronze',
  paused: 'bg-quanta-cream text-quanta-bronze',
  running: 'bg-quanta-daiquiri text-quanta-turtle',
};

/** Whether a rule runs, or what keeps it from running. */
export function StatusBadge({ status }: { status: RuleStatus }) {
  const t = useTranslate();
  return (
    <span
      data-status={status}
      className={`
        shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap
        ${STYLES[status]}
      `}
    >
      {t(LABELS[status])}
    </span>
  );
}
