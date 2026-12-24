import { useCallback, useState, type FormEvent } from 'react';
import { Form } from 'react-aria-components';
import {
  Accordion,
  AccordionItem,
  AccordionItemTrigger,
  AccordionPanel,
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
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure, type Failure } from '../../failure';
import { buildGroupIndex } from '../../groupGraph';
import { isPseudoRole } from '../../constants';
import { messages } from '../../messages';
import { isManager } from '../../permissions';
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
import { RequiredMark } from '../ListParts/RequiredMark';
import { Notice } from '../Notice/Notice';
import { RolesField } from '../RolesField/RolesField';
import {
  FIELDS_GRID,
  UserSchemaFields,
} from '../UserSchemaFields/UserSchemaFields';

/** Plone's own rule. */
const PASSWORD_LENGTH = 8;

export interface AddUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** `notAddedTo` names the groups Plone didn't add them to. */
  onCreated: (user: { id: string; name: string; notAddedTo?: string }) => void;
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
  const [confirmation, setConfirmation] = useState('');
  const [selected, setSelected] = useState(['Member']);
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure>();

  // Plone's search answers for a username nobody has, without an error.
  const wanted = useDebouncedValue(username.trim());
  const checkUsername = useCallback(async () => {
    if (!wanted) return undefined;
    const { items } = await driver.searchUsers({ search: wanted, limit: 25 });
    return items.some((user) => [user.id, user.username].includes(wanted))
      ? wanted
      : undefined;
  }, [driver, wanted]);
  const { data: taken } = useDriverData(checkUsername);
  const isTaken = taken !== undefined && taken === username.trim();

  const setValue = (name: string, value: unknown) =>
    setValues((current) => ({ ...current, [name]: value }));
  const text = (name: string) => String(values[name] ?? '').trim();

  const fields = data ? profileFields(data.schema) : [];
  const required = fields.filter((field) => field.required && fieldKind(field));
  const optional = fields.filter((field) => !required.includes(field));
  const derived = Object.keys(groups).flatMap((id) =>
    (data?.index[id]?.roles ?? [])
      .filter((role) => role !== 'Member' && !isPseudoRole(role))
      .map((role) =>
        t(messages.userRoleFromGroup, {
          role: roleTitle(role),
          group: data?.index[id]?.title ?? id,
        }),
      ),
  );
  const isValid =
    !!data &&
    text('email') !== '' &&
    (settings.useEmailAsLogin || (username.trim() !== '' && !isTaken)) &&
    (passwordMode === 'link' ||
      (password.length >= PASSWORD_LENGTH && password === confirmation)) &&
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
      const notAddedTo = memberships.failed
        .map(({ id }) => data?.index[id]?.title ?? id)
        .join(', ');
      // Otherwise the list says what's missing, and keeps saying it.
      if (!notAddedTo) {
        notify({
          title: t(messages.userCreated, { name }),
          description: warning && t(messages.warningNotReread),
          variant: 'success',
        });
      }
      onCreated({
        id: user.id,
        name,
        ...(notAddedTo ? { notAddedTo } : {}),
      });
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
      <p className="m-0 -mt-4 text-sm text-quanta-iron">
        {t(messages.userAddHelp)}
      </p>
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
          label={t(messages.userEmail)}
          type="email"
          description={
            settings.useEmailAsLogin ? t(messages.userEmailLogin) : undefined
          }
          value={String(values.email ?? '')}
          onChange={(value) => setValue('email', value)}
          isRequired
          autoFocus
        />
        {!settings.useEmailAsLogin && (
          <TextField
            label={t(messages.userUsername)}
            description={t(messages.userUsernameHelp)}
            value={username}
            onChange={setUsername}
            autoComplete="off"
            isRequired
            isInvalid={isTaken}
            errorMessage={t(messages.userUsernameTaken)}
          />
        )}
        <TextField
          label={t(messages.userFullname)}
          value={String(values.fullname ?? '')}
          onChange={(value) => setValue('fullname', value)}
        />
        <UserSchemaFields
          fields={required}
          values={values}
          onChange={setValue}
        />
        {optional.length > 0 && (
          <Accordion>
            <AccordionItem id="more">
              <AccordionItemTrigger>
                {t(messages.userMoreFields)}
              </AccordionItemTrigger>
              <AccordionPanel>
                <div
                  className={`
                    ${FIELDS_GRID}
                    pt-2
                  `}
                >
                  <UserSchemaFields
                    fields={optional}
                    values={values}
                    onChange={setValue}
                  />
                </div>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        )}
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
            <Radio value="now" description={t(messages.userPasswordNowHelp)}>
              {t(messages.userPasswordNow)}
            </Radio>
          </RadioGroup>
          {passwordMode === 'now' && (
            <div className={FIELDS_GRID}>
              <TextField
                label={t(messages.userPassword)}
                type="password"
                autoComplete="new-password"
                description={t(messages.userPasswordLength, {
                  number: PASSWORD_LENGTH,
                })}
                value={password}
                onChange={setPassword}
                isRequired
              />
              <TextField
                label={t(messages.userPasswordConfirm)}
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={setConfirmation}
                isRequired
                // Not while it's still being typed.
                isInvalid={
                  confirmation.length >= password.length &&
                  confirmation !== password
                }
                errorMessage={t(messages.userPasswordMismatch)}
              />
            </div>
          )}
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h3 className={legend}>{t(messages.userRoles)}</h3>
        {!isManager(viewer) && (
          <p className="m-0 text-sm text-quanta-iron">
            {t(messages.userRolesAtCreation)}
          </p>
        )}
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
          <p role="status" className="m-0 text-xs text-quanta-pigeon">
            {derived.length > 0 &&
              t(messages.userGroupsGiveRoles, { roles: derived.join(', ') })}
          </p>
        </section>
      )}

      {failure && (
        <Notice variant="error" details={[failure.details]}>
          {t(messages.userCreateError)} {t(failure.message)}
        </Notice>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <RequiredMark />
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
