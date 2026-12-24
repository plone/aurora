import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { useContentRulesDriver } from '../driver';
import { messages } from '../messages';
import { useChange } from '../useChange';

export interface DeleteRuleDialogProps {
  /** The rule to delete. The dialog is open while there is one. */
  rule: { id: string; title: string } | null;
  onClose: () => void;
  onDeleted: () => void;
}

/** Confirms deleting a rule. */
export function DeleteRuleDialog({
  rule,
  onClose,
  onDeleted,
}: DeleteRuleDialogProps) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const { run, isSaving } = useChange();

  const onDelete = async () => {
    if (!rule) return;
    const deleted = await run(
      () => driver.deleteRule(rule.id),
      t(messages.deleted, { title: rule.title }),
    );
    onClose();
    if (deleted) onDeleted();
  };

  return (
    <Modal
      isOpen={rule !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      isDismissable={!isSaving}
    >
      <Dialog
        role="alertdialog"
        className="mx-auto flex w-full flex-col gap-4 p-8"
      >
        <Heading slot="title" className="text-xl font-semibold">
          {t(messages.deleteTitle, { title: rule?.title ?? '' })}
        </Heading>
        <p className="text-sm">{t(messages.deleteHelp)}</p>
        <div className="flex justify-end gap-2">
          <Button onPress={onClose} isDisabled={isSaving}>
            {t(messages.cancel)}
          </Button>
          <Button
            variant="destructive"
            accent
            onPress={() => void onDelete()}
            isPending={isSaving}
          >
            {t(messages.deleteConfirm)}
          </Button>
        </div>
      </Dialog>
    </Modal>
  );
}
