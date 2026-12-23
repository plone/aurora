import type { ReactNode } from 'react';
import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { BulkKind, BulkPlan } from '../../bulk';
import { messages } from '../../messages';
import { BULK_LABELS, SkippedList } from './OutcomeNotice';

const DESTRUCTIVE: BulkKind[] = ['deleteUsers', 'deleteGroups'];

export interface BulkDialogProps {
  /** The change to confirm. The dialog is open while there is one. */
  kind: BulkKind | undefined;
  /** Left out until it's known, e.g. before a group is chosen. */
  plan: BulkPlan | undefined;
  names: Record<string, string>;
  isRunning: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** What to choose, or what the change means. */
  children: ReactNode;
}

/** Confirms a bulk change: how many it's for, and who is left out and why. */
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
  isRunning,
  onConfirm,
  onClose,
  children,
}: BulkDialogProps & { kind: BulkKind }) {
  const t = useTranslate();
  const label = t(BULK_LABELS[kind]);
  const isDestructive = DESTRUCTIVE.includes(kind);
  return (
    <>
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {label}
      </Heading>
      {children}
      <div role="status" className="flex flex-col gap-1 text-sm">
        {plan && (
          <>
            <p className="m-0">
              {t(messages.bulkAffected, { number: plan.ids.length })}
            </p>
            <SkippedList skipped={plan.skipped} names={names} />
          </>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button onPress={onClose} isDisabled={isRunning}>
          {t(messages.userCancel)}
        </Button>
        <Button
          variant={isDestructive ? 'destructive' : 'primary'}
          accent
          isDisabled={!plan?.ids.length}
          isPending={isRunning}
          onPress={onConfirm}
        >
          {label}
        </Button>
      </div>
    </>
  );
}
