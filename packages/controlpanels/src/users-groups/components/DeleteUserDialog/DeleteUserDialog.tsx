import { useState } from 'react';
import { Button, Dialog, Heading, Modal } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { REASON_MESSAGES, failureMessage, messages } from '../../messages';
import { userAccess } from '../../permissions';
import type { UsersGroupsSettings, Viewer } from '../../types';
import { loadViewer } from '../../viewer';
import { Notice } from '../Notice/Notice';
import { DELETE_USER_DEFAULTS, DeleteUserOptions } from './DeleteUserOptions';

export interface DeleteUserDialogProps {
  /** The user to delete. The dialog is open while there is one. */
  user: { id: string; name: string } | undefined;
  viewer: Viewer;
  settings: Pick<UsersGroupsSettings, 'userFolders' | 'manyUsers'>;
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
  viewer,
  settings,
  onClose,
  onDeleted,
}: DeleteUserDialogProps & {
  user: NonNullable<DeleteUserDialogProps['user']>;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const [options, setOptions] = useState(DELETE_USER_DEFAULTS);
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  const onDelete = async () => {
    setIsDeleting(true);
    setFailure(undefined);
    try {
      // Again: another Manager may have been deleted a moment ago, and the
      // page may not know it yet.
      const current = await loadViewer(driver, viewer, settings);
      const { reason } = userAccess(current, { id: user.id, roles: [] });
      if (reason) {
        setFailure({ message: REASON_MESSAGES[reason], details: '' });
        return;
      }
      const { failed } = await driver.deleteUsers([user.id], options);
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
      {user.name !== user.id && (
        <ul className="m-0 list-disc ps-5 text-sm wrap-anywhere">
          <li>
            {t(messages.bulkNameWithId, { name: user.name, id: user.id })}
          </li>
        </ul>
      )}
      <DeleteUserOptions
        settings={settings}
        value={options}
        onChange={setOptions}
      />
      {failure && (
        <Notice
          variant="error"
          details={failure.details ? [failure.details] : undefined}
        >
          {t(messages.userDeleteError, { name: user.name })}.{' '}
          {t(failure.message)}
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
          {t(messages.userDelete)}
        </Button>
      </div>
    </>
  );
}
