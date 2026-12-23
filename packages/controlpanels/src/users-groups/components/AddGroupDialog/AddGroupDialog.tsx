import { useState, type FormEvent } from 'react';
import { Form } from 'react-aria-components';
import { Button, Dialog, Heading, Modal, TextField } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { groupRoleOptions } from '../../groupForm';
import { messages } from '../../messages';
import type { RoleInfo, Viewer } from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { Notice } from '../Notice/Notice';
import { RolesField } from '../RolesField/RolesField';

export interface AddGroupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  viewer: Viewer;
  roles: RoleInfo[];
  /** Called with the new group's id. */
  onCreated: (id: string) => void;
}

/** The dialog that adds a group. Its members are added in its sheet, which opens next. */
export function AddGroupDialog({
  isOpen,
  onClose,
  ...props
}: AddGroupDialogProps) {
  return (
    // Not dismissed by a click outside: it would lose what was typed.
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog className="w-full p-8">
        <AddGroupForm onClose={onClose} {...props} />
      </Dialog>
    </Modal>
  );
}

function AddGroupForm({
  onClose,
  viewer,
  roles,
  onCreated,
}: Omit<AddGroupDialogProps, 'isOpen'>) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const roleTitle = useRoleTitle(roles);
  const [values, setValues] = useState({
    title: '',
    id: '',
    description: '',
    email: '',
  });
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  const setValue = (name: keyof typeof values) => (value: string) =>
    setValues((current) => ({ ...current, [name]: value }));
  const id = values.id.trim();
  const title = values.title.trim();
  const isValid = id !== '' && title !== '';

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || isSubmitting) return;
    setIsSubmitting(true);
    setFailure(undefined);
    try {
      const group = await driver.createGroup({
        id,
        title,
        description: values.description.trim() || undefined,
        email: values.email.trim() || undefined,
        roles: Object.keys(selected).filter((role) => selected[role]),
      });
      notify({
        title: t(messages.groupCreated, { name: title }),
        variant: 'success',
      });
      onCreated(group.id);
    } catch (error) {
      setFailure(toFailure(error));
      setIsSubmitting(false);
    }
  };

  return (
    <Form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {t(messages.groupAdd)}
      </Heading>
      <TextField
        label={t(messages.groupTitle)}
        value={values.title}
        onChange={setValue('title')}
        isRequired
        autoFocus
      />
      <TextField
        label={t(messages.groupId)}
        description={t(messages.groupIdHelp)}
        value={values.id}
        onChange={setValue('id')}
        autoComplete="off"
        isRequired
      />
      <TextField
        label={t(messages.groupDescription)}
        value={values.description}
        onChange={setValue('description')}
      />
      <TextField
        label={t(messages.userEmail)}
        type="email"
        value={values.email}
        onChange={setValue('email')}
      />
      <section className="flex flex-col gap-4">
        <h3 className="m-0 text-base font-semibold">{t(messages.userRoles)}</h3>
        <RolesField
          options={groupRoleOptions({
            roles,
            edits: selected,
            viewer,
            index: {},
          })}
          roleTitle={roleTitle}
          onChange={(role, isSelected) =>
            setSelected((current) => ({ ...current, [role]: isSelected }))
          }
        />
      </section>
      {failure && (
        <Notice variant="error" details={[failure.details]}>
          {t(messages.groupCreateError)} {t(failure.message)}
        </Notice>
      )}
      <div className="flex justify-end gap-2">
        <Button onPress={onClose} isDisabled={isSubmitting}>
          {t(messages.userCancel)}
        </Button>
        <Button
          type="submit"
          variant="primary"
          accent
          isDisabled={!isValid}
          isPending={isSubmitting}
        >
          {t(messages.userCreate)}
        </Button>
      </div>
    </Form>
  );
}
