import { Button, Heading, ModalSheet } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import type { Transaction } from '../../types';

export interface ConfirmUndoDialogProps {
  transactions: Transaction[];
  isOpen: boolean;
  /** Formats a transaction's time. */
  formatTime: (time: string) => string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before the selected transactions are undone. */
export function ConfirmUndoDialog({
  transactions,
  isOpen,
  formatTime,
  onConfirm,
  onCancel,
}: ConfirmUndoDialogProps) {
  const t = useTranslate();
  const count = transactions.length;
  return (
    <ModalSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      className="[--modal-max-width:480px]"
    >
      <Heading slot="title" className="mb-2 text-xl font-bold">
        {count === 1
          ? t(messages.confirmTitle)
          : t(messages.confirmTitleMany, { count })}
      </Heading>
      <p className="text-sm text-quanta-iron">
        {t(messages.confirmDescription)}
      </p>
      <ul
        className={`
          mt-4 flex max-h-48 flex-col gap-2 overflow-auto rounded-md bg-quanta-snow p-3 text-sm
          wrap-anywhere text-quanta-space
        `}
      >
        {transactions.map((transaction) => (
          <li key={transaction.id} className="flex flex-col">
            <span>
              {transaction.note ||
                transaction.path ||
                t(messages.noDescription)}
            </span>
            <span className="text-[13px] text-quanta-iron">
              {transaction.user ?? 'Zope'} · {formatTime(transaction.time)}
            </span>
          </li>
        ))}
      </ul>
      {transactions.some((transaction) => transaction.user === null) && (
        <p
          className={`
            mt-4 rounded-md bg-quanta-ballet px-3 py-2 text-[13px] leading-[18px] text-quanta-wine
          `}
        >
          {t(messages.confirmSystem)}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t(messages.cancel)}
        </Button>
        <Button variant="destructive" accent onPress={onConfirm}>
          {t(messages.undo)}
        </Button>
      </div>
    </ModalSheet>
  );
}
