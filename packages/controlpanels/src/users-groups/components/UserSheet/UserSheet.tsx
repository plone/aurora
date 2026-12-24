import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Button,
  Dialog,
  Heading,
  Modal,
  Sheet,
  TextField,
} from '@plone/quanta';
import { CloseIcon } from '@plone/icons';
import {
  useNavigationBlocker,
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import {
  AUTHENTICATED_USERS,
  buildGroupIndex,
  type GroupIndex,
} from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import { userAccess, viewerFrom } from '../../permissions';
import type {
  RoleInfo,
  UserDetails,
  UserSchema,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import {
  missingFields,
  profileFields,
  roleOptions,
  userValues,
  withEdit,
  type Values,
} from '../../userForm';
import { useRoleTitle } from '../../useRoleTitle';
import { DeleteUserDialog } from '../DeleteUserDialog/DeleteUserDialog';
import { GroupsField } from '../GroupsField/GroupsField';
import { Notice } from '../Notice/Notice';
import { RolesField } from '../RolesField/RolesField';
import { UserSchemaFields } from '../UserSchemaFields/UserSchemaFields';

export interface UserSheetProps {
  /** The user to show. The sheet is open while there is one. */
  id: string | undefined;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** Goes back to the list: with unsaved changes the app holds it back. */
  onClose: () => void;
  /** Called after a change was saved. */
  onSaved: () => void;
  onDeleted: (id: string) => void;
  /** Called once the sheet is gone from the page. */
  onClosed?: (id: string) => void;
}

interface UserData {
  user: UserDetails;
  schema: UserSchema;
  index: GroupIndex;
}

/**
 * A user's details, over the list: their profile, roles and groups, saved
 * together, and what acts at once (a password reset, deleting them).
 */
export function UserSheet({ id, onClosed, ...props }: UserSheetProps) {
  // The content stays while the sheet slides out.
  const [shown, setShown] = useState(id);
  if (id !== undefined && id !== shown) setShown(id);

  return (
    <Sheet
      position="right"
      size="lg"
      isOpen={id !== undefined}
      onOpenChange={(isOpen) => !isOpen && props.onClose()}
    >
      {shown !== undefined && (
        <SheetBody key={shown} id={shown} onClosed={onClosed} {...props} />
      )}
    </Sheet>
  );
}

function SheetBody({
  id,
  onClosed,
  ...props
}: UserSheetProps & { id: string }) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const load = useCallback(async (): Promise<UserData> => {
    const [user, schema, graph] = await Promise.all([
      driver.getUser(id),
      driver.getUserSchema(),
      driver.listGroupGraph(),
    ]);
    return { user, schema, index: buildGroupIndex(graph) };
  }, [driver, id]);
  const { data, error, isLoading, reload } = useDriverData(load);

  // Nothing takes the focus here: `Sheet` moves it to the dialog, named after
  // the title, once it has slid in. Earlier, it would stop it halfway.
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });
  useEffect(() => () => closed.current?.(id), [id]);

  const name = data?.user.fullname || data?.user.username || id;
  const failure = error && toFailure(error);
  return (
    <div className="flex min-h-full flex-col gap-6">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 wrap-anywhere">
          <Heading slot="title" className="m-0 text-xl font-semibold">
            {name}
          </Heading>
          {data && data.user.username !== name && (
            <span className="text-sm text-quanta-pigeon">
              {data.user.username}
            </span>
          )}
        </div>
        <Button
          variant="icon"
          aria-label={t(messages.userClose)}
          onPress={props.onClose}
        >
          <CloseIcon size="sm" aria-hidden />
        </Button>
      </header>
      {failure ? (
        <div className="flex flex-col items-start gap-3">
          <Notice variant="error" details={[failure.details]}>
            {t(messages.userLoadError)} {t(failure.message)}
          </Notice>
          <Button isPending={isLoading} onPress={() => void reload()}>
            {t(messages.usersRetry)}
          </Button>
        </div>
      ) : data ? (
        <UserForm data={data} name={name} reload={reload} {...props} />
      ) : (
        <p role="status" className="m-0 text-sm">
          {t(messages.userLoading)}
        </p>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h3 id={id} className="m-0 text-base font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

function UserForm({
  data,
  name,
  reload,
  viewer: loggedIn,
  settings,
  roles,
  onSaved,
  onDeleted,
}: Omit<UserSheetProps, 'id' | 'onClosed'> & {
  data: UserData;
  name: string;
  reload: () => Promise<void>;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const roleTitle = useRoleTitle(roles);
  const { user, schema, index } = data;

  const saved = useMemo(() => userValues(user), [user]);
  const [profile, setProfile] = useState<Values>({});
  const [roleEdits, setRoleEdits] = useState<Record<string, boolean>>({});
  const [groupEdits, setGroupEdits] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [problems, setProblems] = useState<{
    texts: string[];
    details: string[];
  }>();

  // Your own roles and groups may have changed since the panel opened, and
  // what would lock you out depends on them.
  const viewer = user.id === loggedIn.id ? viewerFrom(user) : loggedIn;
  const access = userAccess(viewer, user);
  const isReadOnly = !access.edit;
  const isDisabled = isReadOnly || isSaving;

  const values = { ...saved, ...profile };
  const email = schema.fields.email;
  const others = profileFields(schema);
  const missing = missingFields(
    [...(email ? [email] : []), ...others].filter(
      // Not a reason to refuse other changes when it was already missing.
      ({ name }) => name in profile,
    ),
    values,
  );

  const sections = [
    ...(Object.keys(profile).length ? [t(messages.userProfile)] : []),
    ...(Object.keys(roleEdits).length ? [t(messages.userRoles)] : []),
    ...(Object.keys(groupEdits).length ? [t(messages.userGroups)] : []),
  ].join(', ');
  const isDirty = sections !== '';

  const setValue = (field: string, value: unknown) =>
    setProfile((edits) => withEdit(edits, field, value, saved[field]));
  // Once deleted there's nothing to lose, but the app holds navigation back
  // until the changes are gone from the form.
  const [deletedId, setDeletedId] = useState<string>();
  useEffect(() => {
    if (deletedId !== undefined && !isDirty) onDeleted(deletedId);
    // Once, when the user is deleted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deletedId, isDirty]);

  const discard = () => {
    setProfile({});
    setRoleEdits({});
    setGroupEdits({});
    setProblems(undefined);
  };

  const onSave = async () => {
    setIsSaving(true);
    setProblems(undefined);
    const texts: string[] = [];
    const details: string[] = [];
    let isUserSaved = true;
    let failedGroups: string[] = [];
    // The roles before the groups: a role patch is worked out from the groups
    // the user is in.
    if (Object.keys(profile).length || Object.keys(roleEdits).length) {
      try {
        await driver.updateUser(user.id, {
          ...(Object.keys(profile).length ? { properties: profile } : {}),
          ...(Object.keys(roleEdits).length ? { roles: roleEdits } : {}),
        });
      } catch (error) {
        const failure = toFailure(error);
        isUserSaved = false;
        texts.push(`${t(messages.userSaveErrorProfile)} ${t(failure.message)}`);
        details.push(failure.details);
      }
    }
    if (Object.keys(groupEdits).length) {
      try {
        const result = await driver.changeMemberships(user.id, groupEdits);
        failedGroups = result.failed.map((failure) => failure.id);
        details.push(...result.failed.map((failure) => failure.details));
      } catch (error) {
        failedGroups = Object.keys(groupEdits);
        details.push(toFailure(error).details);
      }
      if (failedGroups.length) {
        texts.push(
          t(messages.userSaveErrorGroups, {
            groups: failedGroups
              .map((group) => index[group]?.title ?? group)
              .join(', '),
          }),
        );
      }
    }
    // Always read again: what Plone has now is what counts. The changes stay
    // on screen meanwhile, and what failed stays after, to try again.
    await reload();
    if (isUserSaved) {
      setProfile({});
      setRoleEdits({});
    }
    setGroupEdits(
      Object.fromEntries(
        failedGroups.map((group) => [group, groupEdits[group]]),
      ),
    );
    onSaved();
    setIsSaving(false);
    if (texts.length) setProblems({ texts, details });
    else notify({ title: t(messages.userSaved, { name }), variant: 'success' });
  };

  const onResetPassword = async () => {
    setIsResetting(true);
    try {
      await driver.resetPassword?.(user.id);
      notify({
        title: t(messages.userPasswordSent, { name }),
        variant: 'success',
      });
    } catch (error) {
      const failure = toFailure(error);
      setProblems({
        texts: [
          `${t(messages.userPasswordError, { name })}. ${t(failure.message)}`,
        ],
        details: [failure.details],
      });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <>
      {isReadOnly && access.reason && (
        <Notice>{t(REASON_MESSAGES[access.reason])}</Notice>
      )}

      <Section title={t(messages.userProfile)}>
        <TextField
          label={t(messages.userFullname)}
          value={String(values.fullname ?? '')}
          onChange={(value) => setValue('fullname', value)}
          isDisabled={isDisabled}
        />
        <TextField
          label={t(messages.userEmail)}
          type="email"
          value={String(values.email ?? '')}
          onChange={(value) => setValue('email', value)}
          isDisabled={isDisabled}
          isRequired={email?.required}
          isInvalid={missing.includes('email')}
          errorMessage={t(messages.userRequired)}
        />
        <UserSchemaFields
          fields={others}
          values={values}
          onChange={setValue}
          isDisabled={isDisabled}
          missing={missing}
        />
      </Section>

      <Section title={t(messages.userRoles)}>
        <RolesField
          options={roleOptions({
            roles,
            user,
            edits: roleEdits,
            viewer,
            index,
          })}
          roleTitle={roleTitle}
          isDisabled={isDisabled}
          onChange={(role, isSelected) =>
            setRoleEdits((edits) =>
              withEdit(
                edits,
                role,
                isSelected,
                user.roles.some((item) => item.role === role && item.direct),
              ),
            )
          }
        />
      </Section>

      <Section title={t(messages.userGroups)}>
        <GroupsField
          groups={user.groups
            .map((group) => group.id)
            .filter((group) => group !== AUTHENTICATED_USERS)}
          edits={groupEdits}
          onChange={(group, isMember) =>
            setGroupEdits((edits) =>
              withEdit(
                edits,
                group,
                isMember,
                user.groups.some((item) => item.id === group),
              ),
            )
          }
          index={index}
          viewer={viewer}
          userId={user.id}
          isDisabled={isDisabled}
        />
      </Section>

      {driver.resetPassword && (
        <Section title={t(messages.userPassword)}>
          <p className="m-0 text-sm text-quanta-pigeon">
            {access.credentials || !access.reason
              ? t(
                  user.email
                    ? messages.userPasswordHelp
                    : messages.userPasswordNoEmail,
                )
              : t(REASON_MESSAGES[access.reason])}
          </p>
          <Button
            className="self-start"
            isDisabled={!access.credentials || !user.email}
            isPending={isResetting}
            onPress={() => void onResetPassword()}
          >
            {t(messages.userPasswordSend)}
          </Button>
        </Section>
      )}

      <Section title={t(messages.userDangerZone)}>
        {!access.delete && access.reason && (
          <p className="m-0 text-sm text-quanta-pigeon">
            {t(REASON_MESSAGES[access.reason])}
          </p>
        )}
        <Button
          variant="destructive"
          className="self-start"
          isDisabled={!access.delete}
          onPress={() => setIsDeleteOpen(true)}
        >
          {t(messages.userDelete)}
        </Button>
      </Section>

      {(isDirty || problems) && (
        <div
          className={`
            sticky -bottom-6 z-10 -mx-6 mt-auto -mb-6 flex flex-col gap-3 border-0 border-t
            border-solid border-quanta-smoke bg-quanta-air px-6 py-4 text-sm
          `}
        >
          {problems && (
            <Notice variant="error" details={problems.details}>
              {problems.texts.map((text) => (
                <p key={text} className="m-0">
                  {text}
                </p>
              ))}
            </Notice>
          )}
          {isDirty && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span role="status">{t(messages.userUnsaved, { sections })}</span>
              <div className="flex gap-2">
                <Button onPress={discard} isDisabled={isSaving}>
                  {t(messages.userDiscard)}
                </Button>
                <Button
                  variant="primary"
                  accent
                  isDisabled={missing.length > 0}
                  isPending={isSaving}
                  onPress={() => void onSave()}
                >
                  {t(messages.userSave)}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <LeaveDialog
        isDirty={isDirty}
        name={name}
        sections={sections}
        onDiscard={discard}
      />
      <DeleteUserDialog
        user={isDeleteOpen ? { id: user.id, name } : undefined}
        settings={settings}
        onClose={() => setIsDeleteOpen(false)}
        onDeleted={(deleted) => {
          discard();
          setIsDeleteOpen(false);
          setDeletedId(deleted);
        }}
      />
    </>
  );
}

/** Asks before a navigation that would lose the changes: Escape, a click outside and the back button are navigations too. */
function LeaveDialog({
  isDirty,
  name,
  sections,
  onDiscard,
}: {
  isDirty: boolean;
  name: string;
  sections: string;
  onDiscard: () => void;
}) {
  const t = useTranslate();
  const blocker = useNavigationBlocker(isDirty);
  return (
    <Modal
      isOpen={blocker.isBlocked}
      onOpenChange={(isOpen) => !isOpen && blocker.cancel()}
      isDismissable
    >
      <Dialog role="alertdialog" className="flex w-full flex-col gap-4 p-8">
        <Heading slot="title" className="m-0 text-xl font-semibold">
          {t(messages.userLeaveTitle)}
        </Heading>
        <p className="m-0 text-sm">
          {t(messages.userLeaveDescription, { name, sections })}
        </p>
        <div className="flex justify-end gap-2">
          <Button onPress={blocker.cancel}>
            {t(messages.userKeepEditing)}
          </Button>
          <Button
            variant="destructive"
            accent
            onPress={() => {
              onDiscard();
              blocker.proceed();
            }}
          >
            {t(messages.userDiscardChanges)}
          </Button>
        </div>
      </Dialog>
    </Modal>
  );
}
