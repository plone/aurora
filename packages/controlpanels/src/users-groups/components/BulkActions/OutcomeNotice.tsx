import { Button } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { errorReport, type BulkAction } from '../../bulk';
import { SKIP_REASON_MESSAGES, failureMessage, messages } from '../../messages';
import type { BulkResult } from '../../types';
import { useCopyDetails } from '../../useCopyDetails';
import { Notice } from '../Notice/Notice';
import { BULK_LABELS } from './bulkTexts';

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
    <ul className="m-0 max-h-40 list-disc overflow-y-auto ps-5">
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
  title,
}: {
  skipped: BulkResult['skipped'];
  /** With `{{number}}`. */
  title: Message;
  names: Readonly<Record<string, string>>;
}) {
  const t = useTranslate();
  if (skipped.length === 0) return null;
  return (
    <>
      <p className="m-0">{t(title, { number: skipped.length })}</p>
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
  /** The title of the group or role. */
  target?: string;
}

const COUNTS: Partial<Record<BulkAction['kind'], Message>> = {
  resetPassword: messages.bulkOutcomeSent,
  deleteUsers: messages.bulkOutcomeDeleted,
  deleteGroups: messages.bulkOutcomeDeleted,
};

/** Stays above the list until it's dismissed, or the next bulk change. */
export function OutcomeNotice({
  outcome: { action, result, names, target },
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
  const { succeeded, failed, skipped } = result;

  const copy = useCopyDetails();
  const label = t(BULK_LABELS[action.kind]);
  return (
    <Notice
      variant={failed.length ? 'error' : 'warning'}
      title={t(COUNTS[action.kind] ?? messages.bulkOutcome, {
        succeeded: succeeded.length,
        failed: failed.length,
        skipped: skipped.length,
      })}
      details={failed.map(({ details }) => details)}
      onDismiss={isRetrying ? undefined : onDismiss}
      actions={
        failed.length > 0 && (
          <>
            <Button size="S" accent isPending={isRetrying} onPress={onRetry}>
              {t(messages.bulkRetry, { number: failed.length })}
            </Button>
            <Button
              size="S"
              onPress={() => void copy(errorReport(action.kind, failed))}
            >
              {t(messages.bulkCopy)}
            </Button>
          </>
        )
      }
    >
      <p className="m-0">
        {t(messages.bulkOutcomeHelp, {
          action: target
            ? t(messages.bulkOutcomeTarget, { action: label, target })
            : label,
        })}
      </p>
      <ReasonList
        names={names}
        items={[
          ...failed.map(({ id, status, kind }) => ({
            id,
            reason: t(messages.bulkFailedItem, {
              reason: t(failureMessage(status, kind)),
            }),
          })),
          ...skipped.map(({ id, reason }) => ({
            id,
            reason: t(messages.bulkSkippedItem, {
              reason: t(SKIP_REASON_MESSAGES[reason]),
            }),
          })),
        ]}
      />
    </Notice>
  );
}
