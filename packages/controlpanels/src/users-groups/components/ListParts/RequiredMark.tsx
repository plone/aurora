import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';

/** What the dot next to a label means. */
export function RequiredMark() {
  const t = useTranslate();
  return (
    <span className="me-auto flex items-center gap-1.5 text-xs text-quanta-pigeon">
      <span aria-hidden className="size-1.5 rounded-full bg-quanta-rose" />
      {t(messages.userRequiredMark)}
    </span>
  );
}
