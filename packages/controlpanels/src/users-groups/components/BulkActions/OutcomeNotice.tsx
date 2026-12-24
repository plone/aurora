import { Button } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { errorReport, type BulkAction, type BulkKind } from '../../bulk';
import { SKIP_REASON_MESSAGES, failureMessage, messages } from '../../messages';
import type { BulkResult } from '../../types';
import { Notice } from '../Notice/Notice';

export const BULK_LABELS: Record<BulkKind, Message> = {
  addToGroup: messages.bulkAddToGroup,
  removeFromGroup: messages.bulkRemoveFromGroup,
  addRole: messages.bulkAddRole,
  removeRole: messages.bulkRemoveRole,
  resetPassword: messages.bulkResetPassword,
  deleteUsers: messages.bulkDeleteUsers,
  deleteGroups: messages.bulkDeleteGroups,
};

/** The names, by why they are listed. */
function byReason(
  items: ReadonlyArray<{ id: string; reason: string }>,
  names: Readonly<Record<string, string>>,
): Array<{ reason: string; names: string }> {
  const groups = new Map<string, string[]>();
  for (const { id, reason } of items) {
    groups.set(reason, [...(groups.get(reason) ?? []), names[id] ?? id]);
  }
  return [...groups].map(([reason, list]) => ({
    reason,
    names: list.join(', '),
  }));
}

/** Why some were left out, or failed: one line for each reason. */
export function ReasonList({
  items,
  names,
}: {
  items: ReadonlyArray<{ id: string; reason: string }>;
  names: Readonly<Record<string, string>>;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="m-0 max-h-40 list-none overflow-y-auto p-0">
      {byReason(items, names).map((group) => (
        <li key={group.reason}>
          <strong className="font-medium">{group.names}:</strong> {group.reason}
        </li>
      ))}
    </ul>
  );
}

/** Whom the panel left out, and why. */
export function SkippedList({
  skipped,
  names,
}: {
  skipped: BulkResult['skipped'];
  names: Readonly<Record<string, string>>;
}) {
  const t = useTranslate();
  if (skipped.length === 0) return null;
  return (
    <>
      <p className="m-0">
        {t(messages.bulkSkipped, { number: skipped.length })}
      </p>
      <ReasonList
        names={names}
        items={skipped.map(({ id, reason }) => ({
          id,
          reason: t(SKIP_REASON_MESSAGES[reason]),
        }))}
      />
    </>
  );
}

/** What a bulk change did, when it didn't work for all of them. */
export interface Outcome {
  action: BulkAction;
  result: BulkResult;
  /** By id: a deleted user is no longer in the list. */
  names: Record<string, string>;
}

/** Stays above the list until it's dismissed, or the next bulk change. */
export function OutcomeNotice({
  outcome: { action, result, names },
  isRetrying,
  onRetry,
  onDismiss,
}: {
  outcome: Outcome;
  isRetrying: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const { succeeded, failed, skipped } = result;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(errorReport(action.kind, failed));
      notify({ title: t(messages.bulkCopied), variant: 'success' });
    } catch {
      notify({ title: t(messages.bulkCopyError), variant: 'error' });
    }
  };

  return (
    <Notice
      variant={failed.length ? 'error' : 'info'}
      details={failed.map(({ details }) => details)}
    >
      <p className="m-0 font-semibold">
        {t(messages.bulkOutcome, {
          action: t(BULK_LABELS[action.kind]),
          succeeded: succeeded.length,
          failed: failed.length,
          skipped: skipped.length,
        })}
      </p>
      <ReasonList
        names={names}
        items={failed.map(({ id, status, kind }) => ({
          id,
          reason: t(failureMessage(status, kind)),
        }))}
      />
      <SkippedList skipped={skipped} names={names} />
      <div className="mt-2 flex flex-wrap gap-2">
        {failed.length > 0 && (
          <>
            <Button size="S" isPending={isRetrying} onPress={onRetry}>
              {t(messages.bulkRetry)}
            </Button>
            <Button size="S" onPress={() => void copy()}>
              {t(messages.bulkCopy)}
            </Button>
          </>
        )}
        <Button size="S" isDisabled={isRetrying} onPress={onDismiss}>
          {t(messages.bulkDismiss)}
        </Button>
      </div>
    </Notice>
  );
}
