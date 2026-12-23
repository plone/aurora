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
import {
  LeaveDialog,
  SaveBar,
  SheetFrame,
  SheetSection,
  useOnClosed,
  type Problems,
} from '../SheetParts/SheetParts';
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

  useOnClosed(onClosed, id);

  const name = data?.user.fullname || data?.user.username || id;
  return (
    <SheetFrame
      title={name}
      subtitle={data?.user.username}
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
  const [problems, setProblems] = useState<Problems>();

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

      <SheetSection title={t(messages.userProfile)}>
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
      </SheetSection>

      <SheetSection title={t(messages.userRoles)}>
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
      </SheetSection>

      <SheetSection title={t(messages.userGroups)}>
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
      </SheetSection>

      {driver.resetPassword && (
        <SheetSection title={t(messages.userPassword)}>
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
        </SheetSection>
      )}

      <SheetSection title={t(messages.userDangerZone)}>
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
