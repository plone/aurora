import { useState } from 'react';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { runBulk, type BulkAction, type BulkPlan } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { messages } from '../../messages';
import { BULK_LABELS, type Outcome } from './OutcomeNotice';

/**
 * Runs bulk changes, and keeps what the last one did while there's something
 * to say about it. When it worked for everyone, a toast is enough.
 */
export function useBulkOutcome(onSettled: (failedIds: string[]) => void) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const [outcome, setOutcome] = useState<Outcome>();
  const [isRunning, setIsRunning] = useState(false);

  const run = async (
    action: BulkAction,
    plan: BulkPlan,
    names: Outcome['names'],
  ) => {
    setIsRunning(true);
    const result = await runBulk(driver, action, plan);
    setIsRunning(false);
    const isPartial = result.failed.length + result.skipped.length > 0;
    setOutcome(isPartial ? { action, result, names } : undefined);
    if (result.succeeded.length > 0) {
      notify({
        title: t(messages.bulkDone, {
          action: t(BULK_LABELS[action.kind]),
          number: result.succeeded.length,
        }),
        variant: 'success',
      });
    }
    onSettled(result.failed.map(({ id }) => id));
  };

  return {
    outcome,
    isRunning,
    run,
    /** Only the ones that failed. */
    retry: () => {
      if (!outcome) return;
      const { action, result, names } = outcome;
      void run(
        action,
        { ids: result.failed.map(({ id }) => id), skipped: [] },
        names,
      );
    },
    dismiss: () => setOutcome(undefined),
  };
}
