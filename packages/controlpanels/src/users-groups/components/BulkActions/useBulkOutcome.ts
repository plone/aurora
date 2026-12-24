import { useState } from 'react';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { runBulk, type BulkAction, type BulkPlan } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { counted } from '../../messages';
import { BULK_TEXTS } from './bulkTexts';
import type { Outcome } from './OutcomeNotice';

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
    target?: string,
  ) => {
    setIsRunning(true);
    const result = await runBulk(driver, action, plan);
    setIsRunning(false);
    const isPartial = result.failed.length + result.skipped.length > 0;
    setOutcome(isPartial ? { action, result, names, target } : undefined);
    const number = result.succeeded.length;
    if (number > 0 && !isPartial) {
      notify({
        title: t(counted(number, BULK_TEXTS[action.kind].done), {
          number,
          target: target ?? '',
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
      const { action, result, names, target } = outcome;
      void run(
        action,
        { ids: result.failed.map(({ id }) => id), skipped: [] },
        names,
        target,
      );
    },
    dismiss: () => setOutcome(undefined),
    /** What it did to a row, when it didn't change it. */
    markOf: (id: string): 'failed' | 'skipped' | undefined =>
      outcome?.result.failed.some((item) => item.id === id)
        ? 'failed'
        : outcome?.result.skipped.some((item) => item.id === id)
          ? 'skipped'
          : undefined,
  };
}
