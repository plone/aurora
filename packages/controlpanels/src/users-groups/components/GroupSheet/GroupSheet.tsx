import { useCallback, useEffect, useState } from 'react';
import { Button, Sheet, TextField } from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { groupRoleOptions, groupTitle, intendedRoles } from '../../groupForm';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import {
  groupAccess,
  groupChangesCheck,
  viewerFrom,
  wouldLockOut,
} from '../../permissions';
import type { GroupChanges, GroupDetails, RoleInfo, Viewer } from '../../types';
import { withEdit } from '../../userForm';
import { useRoleTitle } from '../../useRoleTitle';
import { DeleteGroupDialog } from '../DeleteGroupDialog/DeleteGroupDialog';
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
import { MembersField } from './MembersField';

const MEMBERS_PAGE = 50;

export interface GroupSheetProps {
  /** The group to show. The sheet is open while there is one. */
  id: string | undefined;
  viewer: Viewer;
  roles: RoleInfo[];
  /** Goes back to the list: with unsaved changes the app holds it back. */
  onClose: () => void;
  /** Called after a change was saved. */
  onSaved: () => void;
  onDeleted: (id: string) => void;
  /** Called once the sheet is gone from the page. */
  onClosed?: (id: string) => void;
}

interface GroupData {
  group: GroupDetails;
  index: GroupIndex;
  /** The viewer as they are now: each change of members may change them. */
  viewer: Viewer;
}

/**
 * A group's details, over the list: its properties and roles, saved together,
 * and its members, changed at once.
 */
export function GroupSheet({ id, onClosed, ...props }: GroupSheetProps) {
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
}: GroupSheetProps & { id: string }) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const [membersLimit, setMembersLimit] = useState(MEMBERS_PAGE);
  const load = useCallback(async (): Promise<GroupData> => {
    const [group, graph, current] = await Promise.all([
      driver.getGroup(id, { membersLimit }),
      driver.listGroupGraph(),
      // Plone's own `admin` is outside the site: not found, and in no group.
      driver.getUser(viewer.id).then(viewerFrom, () => viewer),
    ]);
    return { group, index: buildGroupIndex(graph), viewer: current };
  }, [driver, id, membersLimit, viewer]);
  const { data, error, isLoading, reload } = useDriverData(load);
  useOnClosed(onClosed, id);

  const name = data ? groupTitle(data.group, t) : id;
  return (
    <SheetFrame
      title={name}
      subtitle={data?.group.id}
      onClose={props.onClose}
      error={error}
      errorMessage={messages.groupLoadError}
      loadingMessage={messages.groupLoading}
      isLoading={isLoading}
      onRetry={() => void reload()}
    >
      {data && (
        <GroupForm
          data={data}
          name={name}
          reload={reload}
          isLoading={isLoading}
          onLoadMore={() => setMembersLimit((limit) => limit + MEMBERS_PAGE)}
          {...props}
        />
      )}
    </SheetFrame>
  );
}

type Properties = Pick<GroupChanges, 'title' | 'description' | 'email'>;
type Property = keyof Properties;

function GroupForm({
  data,
  name,
  reload,
  isLoading,
  onLoadMore,
  roles,
  onSaved,
  onDeleted,
}: Omit<GroupSheetProps, 'id' | 'onClosed' | 'viewer'> & {
  data: GroupData;
  name: string;
  reload: () => Promise<void>;
  isLoading: boolean;
  onLoadMore: () => void;
}) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const roleTitle = useRoleTitle(roles);
  const { group, index, viewer } = data;
  const access = groupAccess(viewer, group, index);

  const [properties, setProperties] = useState<Properties>({});
  const [roleEdits, setRoleEdits] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [problems, setProblems] = useState<Problems>();

  const values = { ...group, ...properties };
  const isTitleMissing = properties.title?.trim() === '';
  const emailCheck = groupChangesCheck(group, properties);
  const lockOut = wouldLockOut(
    viewer,
    { kind: 'deleteGroups', ids: [group.id] },
    index,
  );

  const sections = [
    ...(Object.keys(properties).length ? [t(messages.groupProperties)] : []),
    ...(Object.keys(roleEdits).length ? [t(messages.userRoles)] : []),
  ].join(', ');
  const isDirty = sections !== '';

  // Once deleted there's nothing to lose, but the app holds navigation back
  // until the changes are gone from the form.
  const [deletedId, setDeletedId] = useState<string>();
  useEffect(() => {
    if (deletedId !== undefined && !isDirty) onDeleted(deletedId);
    // Once, when the group is deleted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deletedId, isDirty]);

  const setProperty = (field: Property) => (value: string) =>
    setProperties(
      (edits) =>
        withEdit(
          edits as Record<string, string>,
          field,
          value,
          group[field],
        ) as Properties,
    );
  const discard = () => {
    setProperties({});
    setRoleEdits({});
    setProblems(undefined);
  };

  const onSave = async () => {
    setIsSaving(true);
    setProblems(undefined);
    let notSaved: Array<keyof GroupChanges> = [];
    let failure: Problems | undefined;
    try {
      ({ notSaved } = await driver.updateGroup(group.id, {
        ...properties,
        ...(Object.keys(roleEdits).length
          ? { roles: intendedRoles(group.id, roleEdits, index) }
          : {}),
      }));
      if (notSaved.length) {
        const labels = {
          title: messages.groupTitle,
          description: messages.groupDescription,
          email: messages.userEmail,
          roles: messages.userRoles,
        };
        failure = {
          texts: [
            t(messages.groupNotSaved, {
              fields: notSaved.map((field) => t(labels[field])).join(', '),
            }),
          ],
          details: [],
        };
      }
    } catch (error) {
      const { message, details } = toFailure(error);
      notSaved = ['title', 'description', 'email', 'roles'];
      failure = {
        texts: [`${t(messages.groupSaveError)} ${t(message)}`],
        details: [details],
      };
    }
    // Always read again: what Plone has now is what counts. What it didn't
    // take stays in the form, to try again.
    await reload();
    setProperties((edits) =>
      Object.fromEntries(
        Object.entries(edits).filter(([field]) =>
          notSaved.includes(field as Property),
        ),
      ),
    );
    if (!notSaved.includes('roles')) setRoleEdits({});
    onSaved();
    setIsSaving(false);
    setProblems(failure);
    if (!failure) {
      notify({
        title: t(messages.groupSaved, { name: properties.title ?? name }),
        variant: 'success',
      });
    }
  };

  const isDisabled = !access.properties || isSaving;
  const deleteReason =
    access.reason && !access.delete
      ? access.reason
      : lockOut.blocked
        ? lockOut.reason
        : undefined;

  return (
    <>
      {access.reason && <Notice>{t(REASON_MESSAGES[access.reason])}</Notice>}

      <SheetSection title={t(messages.groupProperties)}>
        <TextField
          label={t(messages.groupTitle)}
          value={group.isSpecial ? name : values.title}
          onChange={setProperty('title')}
          isDisabled={isDisabled}
          isRequired
          isInvalid={isTitleMissing}
          errorMessage={t(messages.userRequired)}
        />
        <TextField
          label={t(messages.groupDescription)}
          value={values.description}
          onChange={setProperty('description')}
          isDisabled={isDisabled}
        />
        <TextField
          label={t(messages.userEmail)}
          type="email"
          value={values.email}
          onChange={setProperty('email')}
          isDisabled={isDisabled}
          isInvalid={emailCheck.blocked}
          errorMessage={t(messages.reasonEmailNotRemovable)}
          description={
            group.email && access.properties && !emailCheck.blocked
              ? t(messages.reasonEmailNotRemovable)
              : undefined
          }
        />
      </SheetSection>

      <SheetSection title={t(messages.userRoles)}>
        {group.isSpecial ? (
          <p className="m-0 text-sm text-quanta-pigeon">
            {t(messages.reasonRolesNotReported)}
          </p>
        ) : (
          <RolesField
            options={groupRoleOptions({
              groupId: group.id,
              roles,
              edits: roleEdits,
              viewer,
              index,
            })}
            roleTitle={roleTitle}
            isDisabled={!access.roles || isSaving}
            onChange={(role, isSelected) =>
              setRoleEdits((edits) =>
                withEdit(
                  edits,
                  role,
                  isSelected,
                  !!index[group.id]?.ownRoles.includes(role),
                ),
              )
            }
          />
        )}
      </SheetSection>

      {!group.isSpecial && (
        <SheetSection title={t(messages.groupMembers)}>
          <MembersField
            group={group}
            name={name}
            index={index}
            viewer={viewer}
            isReadOnly={!access.members}
            isLoading={isLoading}
            onLoadMore={onLoadMore}
            onChanged={async () => {
              await reload();
              onSaved();
            }}
          />
        </SheetSection>
      )}

      {!group.isSpecial && (
        <SheetSection title={t(messages.userDangerZone)}>
          {deleteReason && (
            <p className="m-0 text-sm text-quanta-pigeon">
              {t(REASON_MESSAGES[deleteReason])}
            </p>
          )}
          <Button
            variant="destructive"
            className="self-start"
            isDisabled={!!deleteReason}
            onPress={() => setIsDeleteOpen(true)}
          >
            {t(messages.groupDelete)}
          </Button>
        </SheetSection>
      )}

      <SaveBar
        sections={sections}
        problems={problems}
        isSaving={isSaving}
        isInvalid={isTitleMissing || emailCheck.blocked}
        onDiscard={discard}
        onSave={() => void onSave()}
      />
      <LeaveDialog
        isDirty={isDirty}
        name={name}
        sections={sections}
        onDiscard={discard}
      />
      <DeleteGroupDialog
        group={isDeleteOpen ? { id: group.id, name } : undefined}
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
