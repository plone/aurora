import { useState } from 'react';
import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { failureMessage, messages } from '../../messages';
import { Notice } from '../Notice/Notice';

export interface DeleteGroupDialogProps {
  /** The group to delete. The dialog is open while there is one. */
  group: { id: string; name: string } | undefined;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/** Confirms deleting a group, and says what its members lose. */
export function DeleteGroupDialog({
  group,
  onClose,
  onDeleted,
}: DeleteGroupDialogProps) {
  return (
    <Modal
      isOpen={!!group}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      isDismissable
    >
      <Dialog role="alertdialog" className="flex w-full flex-col gap-4 p-8">
        {group && (
          <Confirmation group={group} onClose={onClose} onDeleted={onDeleted} />
        )}
      </Dialog>
    </Modal>
  );
}

function Confirmation({
  group,
  onClose,
  onDeleted,
}: DeleteGroupDialogProps & {
  group: NonNullable<DeleteGroupDialogProps['group']>;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const { name } = group;

  const onDelete = async () => {
    setIsDeleting(true);
    setFailure(undefined);
    try {
      const { failed } = await driver.deleteGroups([group.id]);
      if (failed.length > 0) {
        const [{ status, kind, details }] = failed;
        setFailure({ message: failureMessage(status, kind), details });
        return;
      }
      notify({ title: t(messages.groupDeleted, { name }), variant: 'success' });
      onDeleted(group.id);
    } catch (error) {
      setFailure(toFailure(error));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {t(messages.groupDeleteTitle, { name })}
      </Heading>
      <p className="m-0 text-sm">{t(messages.groupDeleteExplanation)}</p>
      {failure && (
        <Notice variant="error" details={[failure.details]}>
          {t(messages.groupDeleteError, { name })}. {t(failure.message)}
        </Notice>
      )}
      <div className="flex justify-end gap-2">
        <Button autoFocus onPress={onClose} isDisabled={isDeleting}>
          {t(messages.userCancel)}
        </Button>
        <Button
          variant="destructive"
          accent
          onPress={() => void onDelete()}
          isPending={isDeleting}
        >
          {t(messages.groupDelete)}
        </Button>
      </div>
    </>
  );
}
