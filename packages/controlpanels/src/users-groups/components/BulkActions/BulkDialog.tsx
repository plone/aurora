import type { ReactNode } from 'react';
import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { BulkKind, BulkPlan } from '../../bulk';
import { counted, messages } from '../../messages';
import { BULK_LABELS, BULK_TEXTS } from './bulkTexts';
import { SkippedList } from './OutcomeNotice';

/** The names listed before "and 7 more". */
const NAMES_SHOWN = 5;

const DESTRUCTIVE: BulkKind[] = ['deleteUsers', 'deleteGroups'];

export interface BulkDialogProps {
  /** The change to confirm. The dialog is open while there is one. */
  kind: BulkKind | undefined;
  /** Left out until it's known, e.g. before a group is chosen. */
  plan: BulkPlan | undefined;
  names: Record<string, string>;
  /** The group or role, once there is one. */
  target?: string;
  isRunning: boolean;
  /** There's nothing to choose: the focus starts on Cancel. */
  isConfirmation?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** What to choose, or what the change means. */
  children: ReactNode;
}

/** Confirms a bulk change: whom it's for, and who is left out and why. */
export function BulkDialog({ kind, onClose, ...props }: BulkDialogProps) {
  return (
    <Modal
      isOpen={!!kind}
      onOpenChange={(isOpen) => !isOpen && !props.isRunning && onClose()}
      isDismissable={!props.isRunning}
    >
      <Dialog
        role={kind && DESTRUCTIVE.includes(kind) ? 'alertdialog' : 'dialog'}
        className="flex w-full flex-col gap-4 p-8"
      >
        {kind && <Content kind={kind} onClose={onClose} {...props} />}
      </Dialog>
    </Modal>
  );
}

function Content({
  kind,
  plan,
  names,
  target,
  isRunning,
  isConfirmation = DESTRUCTIVE.includes(kind),
  onConfirm,
  onClose,
  children,
}: BulkDialogProps & { kind: BulkKind }) {
  const t = useTranslate();
  const label = t(BULK_LABELS[kind]);
  const isDestructive = DESTRUCTIVE.includes(kind);
  const texts = BULK_TEXTS[kind];
  const number = plan?.ids.length ?? 0;
  // The ones it's already true for don't count.
  const total =
    number +
    (plan?.skipped.filter(({ reason }) => reason !== 'unchanged').length ?? 0);
  // Every name before deleting: the others can be undone.
  const listed = isDestructive && plan ? plan.ids.slice(0, NAMES_SHOWN) : [];
  return (
    <>
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {plan
          ? t(counted(total, texts.title), {
              number: total,
              target: target ?? '',
            })
          : label}
      </Heading>
      {children}
      {listed.length > 0 && (
        <ul className="m-0 list-disc ps-5 text-sm wrap-anywhere">
          {listed.map((id) => (
            <li key={id}>
              {names[id] && names[id] !== id
                ? t(messages.bulkNameWithId, { name: names[id], id })
                : id}
            </li>
          ))}
          {number > listed.length && (
            <li>
              {t(messages.bulkAndMore, { number: number - listed.length })}
            </li>
          )}
        </ul>
      )}
      <div role="status" className="flex flex-col gap-1 text-sm">
        {plan && (
          <SkippedList
            skipped={plan.skipped}
            names={names}
            title={
              isDestructive ? messages.bulkNotDeleted : messages.bulkSkipped
            }
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button
          // Never the button that deletes.
          autoFocus={isConfirmation}
          onPress={onClose}
          isDisabled={isRunning}
        >
          {t(messages.userCancel)}
        </Button>
        <Button
          variant={isDestructive ? 'destructive' : 'primary'}
          accent
          isDisabled={!number}
          isPending={isRunning}
          onPress={onConfirm}
        >
          {plan ? t(counted(number, texts.confirm), { number }) : label}
        </Button>
      </div>
    </>
  );
}
