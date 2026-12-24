import { useCallback, useState } from 'react';
import { useNotify, useTranslate } from '../provider/ControlPanelsProvider';
import { messages } from './messages';

/**
 * Runs a change, and tells the user when it fails. Resolves with whether it
 * worked. `isSaving` is true while one runs.
 */
export function useChange() {
  const t = useTranslate();
  const notify = useNotify();
  const [running, setRunning] = useState(0);

  const run = useCallback(
    async (change: () => Promise<unknown>, success?: string) => {
      setRunning((count) => count + 1);
      try {
        await change();
        if (success) notify({ title: success, variant: 'success' });
        return true;
      } catch (error) {
        notify({
          title: t(messages.saveError),
          description: error instanceof Error ? error.message : undefined,
          variant: 'error',
        });
        return false;
      } finally {
        setRunning((count) => count - 1);
      }
    },
    [notify, t],
  );

  return { run, isSaving: running > 0 };
}
