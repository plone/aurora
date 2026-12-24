import { useCallback } from 'react';
import { useTranslate } from '../provider/ControlPanelsProvider';
import { eventMessage } from './events';

/** An event as a sentence; the ones of add-ons by the title they have. */
export function useEventTitle() {
  const t = useTranslate();
  return useCallback(
    (id: string, title = id) => {
      const message = eventMessage(id);
      return message ? t(message) : title;
    },
    [t],
  );
}
