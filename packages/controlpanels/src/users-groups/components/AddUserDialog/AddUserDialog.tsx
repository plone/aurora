import { useCallback, useState, type FormEvent } from 'react';
import { Form } from 'react-aria-components';
import {
  Button,
  Dialog,
  Heading,
  Modal,
  Radio,
  RadioGroup,
  TextField,
} from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { buildGroupIndex } from '../../groupGraph';
import { messages } from '../../messages';
import type { RoleInfo, UsersGroupsSettings, Viewer } from '../../types';
import {
  fieldKind,
  missingFields,
  newUserRoleOptions,
  profileFields,
  type Values,
} from '../../userForm';
import { useRoleTitle } from '../../useRoleTitle';
import { GroupsField } from '../GroupsField/GroupsField';
import { Notice } from '../Notice/Notice';
import { RolesField } from '../RolesField/RolesField';
import { UserSchemaFields } from '../UserSchemaFields/UserSchemaFields';

export interface AddUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** Called with the new user's id. */
  onCreated: (id: string) => void;
}

/**
 * The dialog that adds a user, with their roles and groups. They get a link
 * to choose a password, or the password set here.
 */
export function AddUserDialog({
  isOpen,
  onClose,
  ...props
}: AddUserDialogProps) {
  return (
    // Not dismissed by a click outside: it would lose what was typed.
    <Modal isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog className="w-full p-8">
        <AddUserForm onClose={onClose} {...props} />
      </Dialog>
    </Modal>
  );
}

const legend = 'm-0 text-base font-semibold';

function AddUserForm({
  onClose,
  viewer,
  settings,
  roles,
  onCreated,
}: Omit<AddUserDialogProps, 'isOpen'>) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const roleTitle = useRoleTitle(roles);
  const { setPassword: canSetPassword } = driver.capabilities;

  const load = useCallback(async () => {
    const [schema, graph] = await Promise.all([
      driver.getUserSchema(),
      driver.listGroupGraph(),
    ]);
    return { schema, index: buildGroupIndex(graph) };
  }, [driver]);
  const { data, error, reload } = useDriverData(load);

  const [values, setValues] = useState<Values>({});
  const [username, setUsername] = useState('');
  const [passwordMode, setPasswordMode] = useState<'link' | 'now'>('link');
  const [password, setPassword] = useState('');
  const [selected, setSelected] = useState(['Member']);
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  const setValue = (name: string, value: unknown) =>
    setValues((current) => ({ ...current, [name]: value }));
  const text = (name: string) => String(values[name] ?? '').trim();

  const fields = data ? profileFields(data.schema) : [];
  const required = fields.filter((field) => field.required && fieldKind(field));
  const optional = fields.filter((field) => !required.includes(field));
  const isValid =
    !!data &&
    text('email') !== '' &&
    (settings.useEmailAsLogin || username.trim() !== '') &&
    (passwordMode === 'link' || password !== '') &&
    missingFields(required, values).length === 0;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || isSubmitting) return;
    setIsSubmitting(true);
    setFailure(undefined);
    try {
      const { user, memberships, warning } = await driver.createUser({
        ...(settings.useEmailAsLogin ? {} : { username: username.trim() }),
        email: text('email'),
        fullname: text('fullname') || undefined,
        ...(passwordMode === 'now' ? { password } : {}),
        sendPasswordReset: passwordMode === 'link',
        roles: selected,
        groups: Object.keys(groups),
        properties: Object.fromEntries(
          fields
            .filter(
              ({ name }) =>
                ![undefined, null, ''].includes(values[name] as string),
            )
            .map(({ name }) => [name, values[name]]),
        ),
      });
      const name = user.fullname || user.username;
      if (memberships.failed.length) {
        notify({
          title: t(messages.userCreatedGroupsError, {
            name,
            groups: memberships.failed
              .map(({ id }) => data?.index[id]?.title ?? id)
              .join(', '),
          }),
          variant: 'error',
        });
      } else {
        notify({
          title: t(messages.userCreated, { name }),
          description: warning && t(messages.warningNotReread),
          variant: 'success',
        });
      }
      onCreated(user.id);
    } catch (reason) {
      setFailure(toFailure(reason));
      setIsSubmitting(false);
    }
  };

  return (
    <Form onSubmit={onSubmit} className="flex flex-col gap-6">
      <Heading slot="title" className="m-0 text-xl font-semibold">
        {t(messages.userAdd)}
      </Heading>
      {error && (
        <div className="flex flex-col items-start gap-3">
          <Notice variant="error" details={[toFailure(error).details]}>
            {t(messages.usersLoadError)} {t(toFailure(error).message)}
          </Notice>
          <Button onPress={() => void reload()}>
            {t(messages.usersRetry)}
          </Button>
        </div>
      )}

      <section className="flex flex-col gap-4">
        <h3 className={legend}>{t(messages.userAccount)}</h3>
        <TextField
          label={t(messages.userFullname)}
          value={String(values.fullname ?? '')}
          onChange={(value) => setValue('fullname', value)}
          autoFocus
        />
        <TextField
          label={t(messages.userEmail)}
          type="email"
          value={String(values.email ?? '')}
          onChange={(value) => setValue('email', value)}
          isRequired
        />
        {!settings.useEmailAsLogin && (
          <TextField
            label={t(messages.userUsername)}
            description={t(messages.userUsernameHelp)}
            value={username}
            onChange={setUsername}
            autoComplete="off"
            isRequired
          />
        )}
        <UserSchemaFields
          fields={required}
          values={values}
          onChange={setValue}
        />
      </section>

      {canSetPassword && (
        <section className="flex flex-col gap-4">
          <h3 className={legend}>{t(messages.userPassword)}</h3>
          <RadioGroup
            aria-label={t(messages.userPassword)}
            value={passwordMode}
            onChange={(value) => setPasswordMode(value as 'link' | 'now')}
          >
            <Radio value="link" description={t(messages.userPasswordLinkHelp)}>
              {t(messages.userPasswordLink)}
            </Radio>
            <Radio value="now">{t(messages.userPasswordNow)}</Radio>
          </RadioGroup>
          {passwordMode === 'now' && (
            <TextField
              label={t(messages.userPassword)}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              isRequired
            />
          )}
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h3 className={legend}>{t(messages.userRoles)}</h3>
        <RolesField
          options={newUserRoleOptions(viewer, roles, selected)}
          roleTitle={roleTitle}
          onChange={(role, isSelected) =>
            setSelected((current) =>
              isSelected
                ? [...current, role]
                : current.filter((id) => id !== role),
            )
          }
        />
      </section>

      {data && (
        <section className="flex flex-col gap-4">
          <h3 className={legend}>{t(messages.userGroups)}</h3>
          <GroupsField
            groups={[]}
            edits={groups}
            onChange={(group, isMember) =>
              setGroups(({ [group]: _, ...rest }) =>
                isMember ? { ...rest, [group]: true } : rest,
              )
            }
            index={data.index}
            viewer={viewer}
          />
        </section>
      )}

      {optional.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            {t(messages.userMoreFields)}
          </summary>
          <div className="mt-4 flex flex-col gap-4">
            <UserSchemaFields
              fields={optional}
              values={values}
              onChange={setValue}
            />
          </div>
        </details>
      )}

      {failure && (
        <Notice variant="error" details={[failure.details]}>
          {t(messages.userCreateError)} {t(failure.message)}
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
