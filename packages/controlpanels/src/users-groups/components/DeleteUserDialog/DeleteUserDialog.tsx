import { useState } from 'react';
import { Button, Checkbox, Dialog, Heading, Modal } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { failureMessage, messages } from '../../messages';
import type { UsersGroupsSettings } from '../../types';
import { Notice } from '../Notice/Notice';

export interface DeleteUserDialogProps {
  /** The user to delete. The dialog is open while there is one. */
  user: { id: string; name: string } | undefined;
  settings: Pick<UsersGroupsSettings, 'userFolders'>;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/**
 * Confirms deleting a user, and what goes with them: their local roles, and
 * their personal folder on sites that have them.
 */
export function DeleteUserDialog({
  user,
  onClose,
  ...props
}: DeleteUserDialogProps) {
  return (
    <Modal
      isOpen={!!user}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      isDismissable
    >
      <Dialog role="alertdialog" className="flex w-full flex-col gap-4 p-8">
        {user && <Confirmation user={user} onClose={onClose} {...props} />}
      </Dialog>
    </Modal>
  );
}

function Confirmation({
  user,
  settings,
  onClose,
  onDeleted,
}: DeleteUserDialogProps & {
  user: NonNullable<DeleteUserDialogProps['user']>;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const canCleanUp = driver.capabilities.localRolesCleanup;
  const [deleteLocalRoles, setDeleteLocalRoles] = useState(true);
  const [deleteMemberAreas, setDeleteMemberAreas] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  const onDelete = async () => {
    setIsDeleting(true);
    setFailure(undefined);
    try {
      const { failed } = await driver.deleteUsers([user.id], {
        deleteLocalRoles,
        deleteMemberAreas,
      });
      if (failed.length > 0) {
        const [{ status, kind, details }] = failed;
        setFailure({ message: failureMessage(status, kind), details });
        return;
      }
      notify({
        title: t(messages.userDeleted, { name: user.name }),
        variant: 'success',
      });
      onDeleted(user.id);
    } catch (error) {
      setFailure(toFailure(error));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {t(messages.userDeleteTitle, { name: user.name })}
      </Heading>
      <p className="m-0 text-sm">{t(messages.userDeleteExplanation)}</p>
      {canCleanUp && (
        <Checkbox
          isSelected={deleteLocalRoles}
          onChange={setDeleteLocalRoles}
          description={t(messages.userDeleteLocalRolesHelp)}
        >
          {t(messages.userDeleteLocalRoles)}
        </Checkbox>
      )}
      {canCleanUp && settings.userFolders && (
        <Checkbox
          isSelected={deleteMemberAreas}
          onChange={setDeleteMemberAreas}
        >
          {t(messages.userDeleteFolder)}
        </Checkbox>
      )}
      {failure && (
        <Notice variant="error" details={[failure.details]}>
          {t(messages.userDeleteError, { name: user.name })}.{' '}
          {t(failure.message)}
        </Notice>
      )}
      <div className="flex justify-end gap-2">
        <Button onPress={onClose} isDisabled={isDeleting}>
          {t(messages.userCancel)}
        </Button>
        <Button
          variant="destructive"
          accent
          onPress={() => void onDelete()}
          isPending={isDeleting}
        >
          {t(messages.userDelete)}
        </Button>
      </div>
    </>
  );
}
