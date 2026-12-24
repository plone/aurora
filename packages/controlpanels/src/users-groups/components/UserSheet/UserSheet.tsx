import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Sheet, TextField } from '@plone/quanta';
import {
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
import { UserIcon } from '@plone/icons';
import { REASON_MESSAGES, messages } from '../../messages';
import { userAccess } from '../../permissions';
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
import { loadViewer } from '../../viewer';
import { DeleteUserDialog } from '../DeleteUserDialog/DeleteUserDialog';
import { GroupsField } from '../GroupsField/GroupsField';
import { LockedReason } from '../LockedReason/LockedReason';
import { Notice } from '../Notice/Notice';
import { RolesField } from '../RolesField/RolesField';
import {
  LeaveDialog,
  SaveBar,
  SheetFrame,
  SheetSection,
  useOnClosed,
  type Problems,
} from '../SheetParts/SheetParts';
import { StatusChip } from '../StatusChip/StatusChip';
import {
  FIELDS_GRID,
  UserSchemaFields,
} from '../UserSchemaFields/UserSchemaFields';

export interface UserSheetProps {
  /** The user to show. The sheet is open while there is one. */
  id: string | undefined;
  viewer: Viewer;
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** A group's sheet. */
  groupHref?: (id: string) => string;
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
  /** The viewer as they are now: they may have changed since the panel opened. */
  viewer: Viewer;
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
  viewer,
  ...props
}: UserSheetProps & { id: string }) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const { manyUsers } = props.settings;
  const load = useCallback(async (): Promise<UserData> => {
    const loaded = driver.getUser(id);
    const [user, schema, graph, current] = await Promise.all([
      loaded,
      driver.getUserSchema(),
      driver.listGroupGraph(),
      loadViewer(driver, viewer, {
        manyUsers,
        concernsManagers: () =>
          loaded.then(({ roles }) =>
            roles.some(({ role }) => role === 'Manager'),
          ),
      }),
    ]);
    return { user, schema, index: buildGroupIndex(graph), viewer: current };
  }, [driver, id, viewer, manyUsers]);
  const { data, error, isLoading, reload } = useDriverData(load);

  useOnClosed(onClosed, id);

  const name = data?.user.fullname || data?.user.username || id;
  return (
    <SheetFrame
      title={name}
      subtitle={[...new Set([id, data?.user.email])]
        .filter((text) => text && text !== name)
        .join(' · ')}
      icon={UserIcon}
      mark={id === viewer.id && <StatusChip>{t(messages.userYou)}</StatusChip>}
      onClose={props.onClose}
      error={error}
      errorMessage={messages.userLoadError}
      loadingMessage={messages.userLoading}
      isLoading={isLoading}
      onRetry={() => void reload()}
    >
      {data && <UserForm data={data} name={name} reload={reload} {...props} />}
    </SheetFrame>
  );
}

function UserForm({
  data,
  name,
  reload,
  settings,
  roles,
  groupHref,
  onSaved,
  onDeleted,
}: Omit<UserSheetProps, 'id' | 'viewer' | 'onClosed'> & {
  data: UserData;
  name: string;
  reload: () => Promise<void>;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const roleTitle = useRoleTitle(roles);
  const { user, schema, index, viewer } = data;

  const saved = useMemo(() => userValues(user), [user]);
  const [profile, setProfile] = useState<Values>({});
  const [roleEdits, setRoleEdits] = useState<Record<string, boolean>>({});
  const [groupEdits, setGroupEdits] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [problems, setProblems] = useState<Problems>();

  const access = userAccess(viewer, user);
  const isReadOnly = !access.edit;
  const isDisabled = isReadOnly || isSaving;
  const field = { isReadOnly, isDisabled: isSaving };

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
  const groupName = (id: string) => index[id]?.title ?? id;
  const changes = [
    ...Object.entries(profile).map(([id, value]) => {
      const label =
        id === 'fullname'
          ? t(messages.userFullname)
          : id === 'email'
            ? t(messages.userEmail)
            : (schema.fields[id]?.title ?? id);
      if (typeof value === 'boolean') return label;
      const text =
        schema.fields[id]?.choices?.find((choice) => choice.value === value)
          ?.title ?? String(value ?? '');
      return text.trim()
        ? t(messages.userChange, { field: label, value: text })
        : t(messages.userChangeRemoved, { field: label });
    }),
    ...Object.entries(roleEdits).map(([role, isOn]) =>
      t(isOn ? messages.userChangeRoleAdded : messages.userChangeRoleRemoved, {
        role: roleTitle(role),
      }),
    ),
    ...Object.entries(groupEdits).map(([group, isMember]) =>
      t(
        isMember
          ? messages.userChangeGroupAdded
          : messages.userChangeGroupRemoved,
        { group: groupName(group) },
      ),
    ),
  ];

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
            groups: failedGroups.map(groupName).join(', '),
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
        <Notice variant="neutral" title={t(messages.userReadOnly)}>
          {access.reason === 'protectedUser'
            ? t(messages.userReadOnlyManager, { name })
            : t(REASON_MESSAGES[access.reason])}
        </Notice>
      )}
      {user.id === viewer.id && (
        <Notice variant="neutral" title={t(messages.userOwnAccount)}>
          {t(messages.userOwnAccountHelp)}
        </Notice>
      )}

      <SheetSection
        title={t(messages.userProfile)}
        isDirty={Object.keys(profile).length > 0}
      >
        <div className={FIELDS_GRID}>
          <TextField
            label={t(messages.userFullname)}
            value={String(values.fullname ?? '')}
            onChange={(value) => setValue('fullname', value)}
            {...field}
          />
          <TextField
            label={t(messages.userEmail)}
            type="email"
            value={String(values.email ?? '')}
            onChange={(value) => setValue('email', value)}
            {...field}
            isRequired={email?.required}
            isInvalid={missing.includes('email')}
            errorMessage={t(messages.userRequired)}
          />
          {!settings.useEmailAsLogin && (
            <TextField
              label={t(messages.userUsername)}
              description={t(messages.userUsernameFixed)}
              value={user.username}
              isReadOnly
            />
          )}
          <UserSchemaFields
            fields={others}
            values={values}
            onChange={setValue}
            {...field}
            missing={missing}
          />
        </div>
      </SheetSection>

      <SheetSection
        title={t(messages.userRoles)}
        isDirty={Object.keys(roleEdits).length > 0}
      >
        <RolesField
          options={roleOptions({
            roles,
            user,
            edits: roleEdits,
            viewer,
            index,
          })}
          roleTitle={roleTitle}
          groupHref={groupHref}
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
      </SheetSection>

      <SheetSection
        title={t(messages.userGroups)}
        isDirty={Object.keys(groupEdits).length > 0}
      >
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
          groupHref={groupHref}
          isDisabled={isDisabled}
        />
      </SheetSection>

      {driver.resetPassword && (
        <SheetSection title={t(messages.userPassword)}>
          <p className="m-0 text-sm text-quanta-iron">
            {t(messages.userPasswordHelp)}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              accent
              isDisabled={!access.credentials || !user.email}
              isPending={isResetting}
              onPress={() => void onResetPassword()}
            >
              {t(messages.userPasswordSend)}
            </Button>
            {access.credentials && user.email && (
              <span className="text-xs text-quanta-pigeon">
                {t(messages.userPasswordAtOnce)}
              </span>
            )}
          </div>
          {access.credentials
            ? !user.email && (
                <LockedReason>{t(messages.userPasswordNoEmail)}</LockedReason>
              )
            : access.reason && (
                <LockedReason>
                  {access.reason === 'protectedUser'
                    ? t(messages.userPasswordManagerOnly)
                    : t(REASON_MESSAGES[access.reason])}
                </LockedReason>
              )}
        </SheetSection>
      )}

      <SheetSection title={t(messages.userDelete)}>
        <p className="m-0 text-sm text-quanta-iron">
          {t(messages.userDeleteHelp)}
        </p>
        <Button
          variant="destructive"
          className="self-start"
          isDisabled={!access.delete}
          onPress={() => setIsDeleteOpen(true)}
        >
          {t(messages.userDeleteOpen)}
        </Button>
        {!access.delete && access.reason && (
          <LockedReason>
            {access.reason === 'protectedUser'
              ? t(messages.userDeleteManagerOnly)
              : t(REASON_MESSAGES[access.reason])}
          </LockedReason>
        )}
      </SheetSection>

      <SaveBar
        sections={sections}
        problems={problems}
        isSaving={isSaving}
        isInvalid={missing.length > 0}
        onDiscard={discard}
        onSave={() => void onSave()}
      />

      <LeaveDialog
        isDirty={isDirty}
        name={name}
        changes={changes}
        onDiscard={discard}
      />
      <DeleteUserDialog
        user={isDeleteOpen ? { id: user.id, name } : undefined}
        viewer={viewer}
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
