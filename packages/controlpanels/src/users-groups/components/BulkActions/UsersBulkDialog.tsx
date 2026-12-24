import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  ComboBox,
  ComboBoxItem,
  Select,
  SelectItem,
} from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../shared/useDriverData';
import { planUsers, type BulkPlan, type UsersBulkAction } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import { assignableRoles, canAddToGroup } from '../../permissions';
import type {
  RoleInfo,
  UserSummary,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { loadViewer } from '../../viewer';
import {
  DELETE_USER_DEFAULTS,
  DeleteUserOptions,
} from '../DeleteUserDialog/DeleteUserOptions';
import { Loading } from '../ListParts/ListParts';
import { Notice } from '../Notice/Notice';
import { userTitle } from '../UsersList/usersTable';
import { BulkDialog } from './BulkDialog';

/** A site can have thousands of groups. */
const SHOWN = 50;

export type UsersBulkKind = UsersBulkAction['kind'];

export interface UsersBulkDialogProps {
  /** The dialog is open while there is one. */
  kind: UsersBulkKind | undefined;
  /** The selected users. */
  users: UserSummary[];
  viewer: Viewer;
  settings: Pick<UsersGroupsSettings, 'userFolders' | 'manyUsers'>;
  roles: RoleInfo[];
  isRunning: boolean;
  onClose: () => void;
  onRun: (
    action: UsersBulkAction,
    plan: BulkPlan,
    names: Record<string, string>,
    target?: string,
  ) => void;
}

/** Chooses the group or role of a change to several users, and confirms it. */
export function UsersBulkDialog(props: UsersBulkDialogProps) {
  // Starts again for each change.
  return <Choice key={props.kind ?? 'closed'} {...props} />;
}

function Choice({
  kind,
  users,
  viewer,
  settings,
  roles,
  isRunning,
  onClose,
  onRun,
}: UsersBulkDialogProps) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const [groupId, setGroupId] = useState<string>();
  const [role, setRole] = useState<string>();
  const [options, setOptions] = useState(DELETE_USER_DEFAULTS);

  // The graph also says what would lock the viewer out.
  const needsIndex = !!kind && !['resetPassword', 'deleteUsers'].includes(kind);
  const isOpen = !!kind;
  const { manyUsers } = settings;
  const concernsManagers = users.some(({ roles }) =>
    roles.some((item) => item.role === 'Manager'),
  );
  const load = useCallback(async () => {
    if (!isOpen) return undefined;
    const [graph, current] = await Promise.all([
      needsIndex ? driver.listGroupGraph() : [],
      loadViewer(driver, viewer, {
        manyUsers,
        concernsManagers: () => concernsManagers,
      }),
    ]);
    return { index: buildGroupIndex(graph), current };
  }, [driver, isOpen, needsIndex, viewer, manyUsers, concernsManagers]);
  const { data, error, isLoading, reload } = useDriverData(load);
  const index = data?.index;

  let action: UsersBulkAction | undefined;
  if (kind === 'addToGroup' || kind === 'removeFromGroup') {
    if (groupId !== undefined) action = { kind, groupId };
  } else if (kind === 'addRole' || kind === 'removeRole') {
    if (role !== undefined) action = { kind, role };
  } else if (kind === 'deleteUsers') {
    action = { kind, options };
  } else if (kind) {
    action = { kind };
  }
  const plan =
    action && data
      ? planUsers(action, users, data.current, data.index)
      : undefined;
  const names = Object.fromEntries(
    users.map((user) => [user.id, userTitle(user)]),
  );
  const roleTitle = useRoleTitle(roles);
  const target =
    groupId !== undefined
      ? (index?.[groupId]?.title ?? groupId)
      : role !== undefined
        ? roleTitle(role)
        : undefined;
  const failure = error && toFailure(error);

  return (
    <BulkDialog
      kind={kind}
      plan={plan}
      names={names}
      target={target}
      isRunning={isRunning}
      onClose={onClose}
      onConfirm={() => action && plan && onRun(action, plan, names, target)}
    >
      {failure && (
        <div className="flex flex-col items-start gap-3">
          <Notice variant="error" details={[failure.details]}>
            {t(messages.groupsLoadError)} {t(failure.message)}
          </Notice>
          <Button isPending={isLoading} onPress={() => void reload()}>
            {t(messages.usersRetry)}
          </Button>
        </div>
      )}
      {!index && !failure && <Loading label={messages.groupsLoading} />}
      {index && (kind === 'addToGroup' || kind === 'removeFromGroup') && (
        <GroupChoice
          index={index}
          viewer={viewer}
          // Only the groups someone is in can be left.
          only={
            kind === 'removeFromGroup'
              ? users.flatMap((user) => user.groups.map(({ id }) => id))
              : undefined
          }
          value={groupId}
          onChange={setGroupId}
          isDisabled={isRunning}
        />
      )}
      {index && (kind === 'addRole' || kind === 'removeRole') && (
        <RoleChoice
          roles={roles}
          viewer={viewer}
          value={role}
          onChange={setRole}
          isDisabled={isRunning}
        />
      )}
      {kind === 'resetPassword' && (
        <p className="m-0 text-sm">{t(messages.bulkResetExplanation)}</p>
      )}
      {kind === 'deleteUsers' && (
        <>
          <p className="m-0 text-sm">
            {t(messages.bulkDeleteUsersExplanation)}
          </p>
          <DeleteUserOptions
            settings={settings}
            value={options}
            onChange={setOptions}
          />
        </>
      )}
    </BulkDialog>
  );
}

function GroupChoice({
  index,
  viewer,
  only,
  value,
  onChange,
  isDisabled,
}: {
  index: GroupIndex;
  viewer: Viewer;
  only?: string[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  isDisabled: boolean;
}) {
  const t = useTranslate();
  const [text, setText] = useState('');
  const chosen = value === undefined ? undefined : index[value];
  const found = useMemo(() => {
    // With one chosen, its title isn't a search.
    const needle = chosen?.title === text ? '' : text.trim().toLowerCase();
    return Object.values(index)
      .filter(
        (group) =>
          !group.isSpecial &&
          (!only || only.includes(group.id)) &&
          [group.title, group.id].some((item) =>
            item.toLowerCase().includes(needle),
          ),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [index, only, text, chosen]);

  return (
    <ComboBox
      autoFocus
      menuTrigger="input"
      defaultFilter={() => true}
      label={t(messages.bulkGroup)}
      placeholder={t(messages.userGroupSearch)}
      description={
        found.length > SHOWN
          ? t(messages.userGroupsLimited, { number: SHOWN })
          : undefined
      }
      isDisabled={isDisabled}
      inputValue={text}
      onInputChange={setText}
      value={value ?? null}
      onChange={(key) => {
        onChange(key === null ? undefined : String(key));
        if (key !== null) setText(index[String(key)]?.title ?? String(key));
      }}
      items={found.slice(0, SHOWN)}
      renderEmptyState={() => t(messages.groupsNoMatches)}
    >
      {(group) => {
        const check = only
          ? ({ allowed: true } as const)
          : canAddToGroup(viewer, group.id, { id: '', type: 'user' }, index);
        return (
          <ComboBoxItem
            id={group.id}
            textValue={group.title}
            isDisabled={!check.allowed}
          >
            <span className="flex flex-col whitespace-normal">
              <span>{group.title}</span>
              {group.title !== group.id && (
                <span className="text-xs">{group.id}</span>
              )}
              {!check.allowed && (
                <span className="text-xs">
                  {t(REASON_MESSAGES[check.reason])}
                </span>
              )}
            </span>
          </ComboBoxItem>
        );
      }}
    </ComboBox>
  );
}

function RoleChoice({
  roles,
  viewer,
  value,
  onChange,
  isDisabled,
}: {
  roles: RoleInfo[];
  viewer: Viewer;
  value: string | undefined;
  onChange: (role: string) => void;
  isDisabled: boolean;
}) {
  const t = useTranslate();
  const roleTitle = useRoleTitle(roles);
  return (
    <Select
      label={t(messages.bulkRole)}
      value={value ?? null}
      onChange={(key) => key !== null && onChange(String(key))}
      isDisabled={isDisabled}
    >
      {assignableRoles(viewer, roles).map(({ id, reason }) => (
        <SelectItem
          key={id}
          id={id}
          textValue={roleTitle(id)}
          isDisabled={!!reason}
        >
          <span className="flex flex-col whitespace-normal">
            <span>{roleTitle(id)}</span>
            {reason && (
              <span className="text-xs">{t(REASON_MESSAGES[reason])}</span>
            )}
          </span>
        </SelectItem>
      ))}
    </Select>
  );
}
