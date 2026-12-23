import { useCallback, useId, useMemo, useRef, useState } from 'react';
import {
  Button,
  Cell,
  Checkbox,
  Column,
  Link,
  Menu,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Row,
  SearchField,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { MoreoptionsIcon } from '@plone/icons';
import {
  useNavigate,
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useMediaQuery } from '../../../shared/useMediaQuery';
import { download } from '../../download';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { messages } from '../../messages';
import { usersGroupsHref } from '../../paths';
import { userAccess } from '../../permissions';
import type {
  GroupRef,
  PrincipalPage,
  RoleInfo,
  UserSummary,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRestoreFocus } from '../../useRestoreFocus';
import { useRoleTitle } from '../../useRoleTitle';
import { AddUserDialog } from '../AddUserDialog/AddUserDialog';
import { BULK_LABELS, OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { SelectionBar } from '../BulkActions/SelectionBar';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import {
  UsersBulkDialog,
  type UsersBulkKind,
} from '../BulkActions/UsersBulkDialog';
import { useSelection } from '../BulkActions/useSelection';
import { CsvImportDialog } from '../CsvImportDialog/CsvImportDialog';
import { DeleteUserDialog } from '../DeleteUserDialog/DeleteUserDialog';
import { RoleBadge } from '../RoleBadge/RoleBadge';
import { UserSheet } from '../UserSheet/UserSheet';
import {
  arrangeUsers,
  userTitle,
  type UsersColumn,
  type UsersSort,
} from './usersTable';

const PAGE = 25;
/** Every group, for the filter: only without "many groups". */
const ALL_GROUPS = 10_000;
const GROUPS_SHOWN = 3;
/** The Select's key for "no filter": never a group or role id. */
const ANY = '@any';
const NARROW = '(max-width: 640px)';

interface Setup {
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** The groups to filter by. Left out with many groups. */
  groups?: GroupRef[];
}

interface UsersPage extends PrincipalPage<UserSummary> {
  /** The search and group the page is for. */
  query: string;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslate();
  return (
    <div role="alert" className="flex items-center gap-3 text-sm">
      <span>{t(messages.usersLoadError)}</span>
      <Button onPress={onRetry}>{t(messages.usersRetry)}</Button>
    </div>
  );
}

export interface UsersListProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
  /** The user whose sheet is open, from the URL. */
  openId?: string;
}

/**
 * The Users tab: every user, with search, filters by group and role, and
 * where each role comes from. With "many users", nothing is listed (or asked
 * of the backend) before a search. A user's sheet opens over the list, which
 * stays as it was.
 */
export function UsersList(props: UsersListProps) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const load = useCallback(async (): Promise<Setup> => {
    const [settings, roles] = await Promise.all([
      driver.getSettings(),
      driver.listRoles(),
    ]);
    if (settings.manyGroups) return { settings, roles };
    const { items } = await driver.searchGroups({ limit: ALL_GROUPS });
    return {
      settings,
      roles,
      // Every user is in `AuthenticatedUsers`.
      groups: items.filter((group) => !group.isSpecial),
    };
  }, [driver]);
  const { data, error, reload } = useDriverData(load);

  if (error) return <LoadError onRetry={() => void reload()} />;
  if (!data) {
    return (
      <p role="status" className="text-sm">
        {t(messages.usersLoading)}
      </p>
    );
  }
  return <Users setup={data} {...props} />;
}

function Users({
  setup,
  viewer,
  basePath,
  openId,
}: UsersListProps & { setup: Setup }) {
  const t = useTranslate();
  const notify = useNotify();
  const navigate = useNavigate();
  const driver = useUsersGroupsDriver();
  const isNarrow = useMediaQuery(NARROW);
  const { settings, roles, groups } = setup;

  const [searchText, setSearchText] = useState('');
  const [group, setGroup] = useState<string>();
  const [role, setRole] = useState<string>();
  const [sort, setSort] = useState<UsersSort>({
    column: 'name',
    direction: 'ascending',
  });
  const search = useDebouncedValue(searchText.trim());
  const searchFirst = settings.manyUsers && !search;

  // "Load more" counts for the search and group it was pressed on.
  const query = JSON.stringify([search, group]);
  const [more, setMore] = useState({ query, limit: PAGE });
  const limit = more.query === query ? more.limit : PAGE;

  const load = useCallback(async (): Promise<UsersPage> => {
    if (searchFirst) return { items: [], mayHaveMore: false, query };
    const page = await driver.searchUsers({
      search: search || undefined,
      groups: group ? [group] : undefined,
      limit,
    });
    return { ...page, query };
  }, [driver, searchFirst, search, group, limit, query]);
  const { data, error, isLoading, reload } = useDriverData(load);

  const roleTitle = useRoleTitle(roles);

  const users = useMemo(
    () => arrangeUsers(data?.items ?? [], { role, sort, roleTitle }),
    [data?.items, role, sort, roleTitle],
  );
  // A failed "Load more" keeps the users it had; a failed search doesn't show
  // the ones of the search before.
  const showUsers = !searchFirst && (!error || data?.query === query);
  const unresolved = users.some((user) => !user.rolesResolved);

  const hrefOf = (id: string) => usersGroupsHref(basePath, 'users', id);
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const exportHelpId = useId();
  const [toDelete, setToDelete] = useState<UserSummary>();
  const close = () => navigate(usersGroupsHref(basePath, 'users'));

  const list = useRef<HTMLDivElement>(null);
  const restoreFocus = useRestoreFocus(list, hrefOf);

  const selection = useSelection(users);
  const [bulkKind, setBulkKind] = useState<UsersBulkKind>();
  const bulk = useBulkOutcome((failedIds) => {
    setBulkKind(undefined);
    // The ones that failed stay selected, to try something else.
    selection.select(failedIds);
    void reload();
    restoreFocus('');
  });
  const bulkKinds: UsersBulkKind[] = [
    'addToGroup',
    'removeFromGroup',
    'addRole',
    'removeRole',
    ...(driver.resetPasswords ? (['resetPassword'] as const) : []),
    'deleteUsers',
  ];

  const actions: UserActions = {
    hrefOf,
    canReset: (user) =>
      !!driver.resetPassword &&
      !!user.email &&
      userAccess(viewer, user).credentials,
    canDelete: (user) => userAccess(viewer, user).delete,
    onReset: async (user) => {
      const name = userTitle(user);
      try {
        await driver.resetPassword?.(user.id);
        notify({
          title: t(messages.userPasswordSent, { name }),
          variant: 'success',
        });
      } catch (reason) {
        notify({
          title: t(messages.userPasswordError, { name }),
          description: t(toFailure(reason).message),
          variant: 'error',
        });
      }
    },
    onDelete: setToDelete,
  };

  const onExport = async () => {
    setIsExporting(true);
    try {
      const file = await driver.exportUsersCsv?.();
      if (file) download(file, 'users.csv');
    } catch (reason) {
      notify({
        title: t(messages.csvExportError),
        description: t(toFailure(reason).message),
        variant: 'error',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const clear = () => {
    setSearchText('');
    setGroup(undefined);
    setRole(undefined);
  };

  const empty = isLoading ? (
    <p className="p-4 text-sm">{t(messages.usersLoading)}</p>
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>{t(messages.usersNoMatches)}</span>
      {(searchText || group || role) && (
        <Button onPress={clear}>{t(messages.usersClear)}</Button>
      )}
    </div>
  );

  return (
    <div
      ref={list}
      tabIndex={-1}
      role="group"
      aria-label={t(messages.sectionUsers)}
      className="flex flex-col gap-4 outline-none"
    >
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          label={t(messages.usersSearch)}
          value={searchText}
          onChange={setSearchText}
          className="w-full max-w-sm"
        />
        {groups && (
          <Select
            label={t(messages.usersFilterGroup)}
            value={group ?? ANY}
            onChange={(key) => setGroup(key === ANY ? undefined : String(key))}
          >
            {[{ id: ANY, title: t(messages.usersAllGroups) }, ...groups].map(
              ({ id, title }) => (
                <SelectItem key={id} id={id}>
                  {title}
                </SelectItem>
              ),
            )}
          </Select>
        )}
        <Select
          label={t(messages.usersFilterRole)}
          value={role ?? ANY}
          onChange={(key) => setRole(key === ANY ? undefined : String(key))}
        >
          <SelectItem id={ANY}>{t(messages.usersAllRoles)}</SelectItem>
          {roles.map(({ id }) => (
            <SelectItem key={id} id={id}>
              {roleTitle(id)}
            </SelectItem>
          ))}
        </Select>
        <div className="ms-auto flex flex-wrap gap-2">
          {driver.exportUsersCsv && (
            <Button
              isPending={isExporting}
              aria-describedby={exportHelpId}
              onPress={() => void onExport()}
            >
              {t(messages.csvExport)}
            </Button>
          )}
          {driver.importUsersCsv && (
            <Button onPress={() => setIsImporting(true)}>
              {t(messages.csvImport)}
            </Button>
          )}
          <Button variant="primary" accent onPress={() => setIsAdding(true)}>
            {t(messages.userAdd)}
          </Button>
        </div>
        {driver.exportUsersCsv && (
          <p
            id={exportHelpId}
            className="m-0 w-full text-end text-xs text-quanta-pigeon"
          >
            {t(messages.csvExportHelp)}
          </p>
        )}
      </div>

      {searchFirst && (
        <div className="flex flex-col items-center gap-1 px-4 py-10 text-center text-sm">
          <p className="m-0 text-base font-semibold">
            {t(messages.usersSearchFirst)}
          </p>
          <p className="m-0 text-quanta-pigeon">
            {t(messages.usersSearchFirstHint)}
          </p>
        </div>
      )}
      {error && !searchFirst && <LoadError onRetry={() => void reload()} />}
      {showUsers && unresolved && (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.usersRolesUnresolved)}
        </p>
      )}
      {bulk.outcome && (
        <OutcomeNotice
          outcome={bulk.outcome}
          isRetrying={bulk.isRunning}
          onRetry={bulk.retry}
          onDismiss={() => {
            bulk.dismiss();
            restoreFocus('');
          }}
        />
      )}
      {showUsers && (
        <SelectionBar
          count={selection.selected.length}
          onClear={() => {
            selection.select([]);
            restoreFocus('');
          }}
        >
          {bulkKinds.map((kind) => (
            <Button
              key={kind}
              size="S"
              isDisabled={bulk.isRunning}
              onPress={() => setBulkKind(kind)}
            >
              {t(BULK_LABELS[kind])}
            </Button>
          ))}
        </SelectionBar>
      )}
      {showUsers &&
        (isNarrow ? (
          <UserCards
            users={users}
            roleTitle={roleTitle}
            empty={empty}
            actions={actions}
            selection={selection}
          />
        ) : (
          <UsersTable
            users={users}
            roleTitle={roleTitle}
            sort={sort}
            onSortChange={setSort}
            empty={empty}
            actions={actions}
            selection={selection}
          />
        ))}

      {/* Always there, so screen readers announce what changes in it. */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p role="status" className="m-0 text-quanta-pigeon">
          {showUsers && !isLoading && (
            <>
              {t(messages.usersShown, { number: users.length })}
              {data?.mayHaveMore && <>. {t(messages.usersMayHaveMore)}</>}
            </>
          )}
        </p>
        {showUsers && data?.query === query && data.mayHaveMore && (
          <Button
            isPending={isLoading}
            onPress={() => setMore({ query, limit: limit + PAGE })}
          >
            {t(messages.usersLoadMore)}
          </Button>
        )}
      </div>

      <UserSheet
        id={openId}
        viewer={viewer}
        settings={settings}
        roles={roles}
        onClose={close}
        onSaved={() => void reload()}
        onDeleted={() => {
          close();
          void reload();
        }}
        onClosed={restoreFocus}
      />
      <UsersBulkDialog
        kind={bulkKind}
        users={selection.selected}
        viewer={viewer}
        settings={settings}
        roles={roles}
        isRunning={bulk.isRunning}
        onClose={() => setBulkKind(undefined)}
        onRun={(...change) => void bulk.run(...change)}
      />
      <DeleteUserDialog
        user={toDelete && { id: toDelete.id, name: userTitle(toDelete) }}
        settings={settings}
        onClose={() => setToDelete(undefined)}
        onDeleted={(id) => {
          setToDelete(undefined);
          void reload();
          restoreFocus(id);
        }}
      />
      <CsvImportDialog
        isOpen={isImporting}
        onClose={() => setIsImporting(false)}
        viewer={viewer}
        settings={settings}
        roles={roles}
        onImported={() => void reload()}
      />
      <AddUserDialog
        isOpen={isAdding}
        onClose={() => setIsAdding(false)}
        viewer={viewer}
        settings={settings}
        roles={roles}
        onCreated={(id) => {
          setIsAdding(false);
          void reload();
          navigate(hrefOf(id));
        }}
      />
    </div>
  );
}

interface UserActions {
  hrefOf: (id: string) => string;
  canReset: (user: UserSummary) => boolean;
  canDelete: (user: UserSummary) => boolean;
  onReset: (user: UserSummary) => void;
  onDelete: (user: UserSummary) => void;
}

interface UsersProps {
  users: UserSummary[];
  roleTitle: (id: string) => string;
  empty: React.ReactNode;
  actions: UserActions;
  selection: ReturnType<typeof useSelection<UserSummary>>;
}

/** The first groups by title, and how many more there are. */
function GroupTitles({ groups }: { groups: GroupRef[] }) {
  const t = useTranslate();
  const rest = groups.length - GROUPS_SHOWN;
  return (
    <span>
      {groups
        .slice(0, GROUPS_SHOWN)
        .map((group) => group.title)
        .join(', ')}
      {rest > 0 && (
        <span className="text-quanta-pigeon">
          {' '}
          {t(messages.usersMoreGroups, { number: rest })}
        </span>
      )}
    </span>
  );
}

const COLUMNS = [
  ['name', messages.usersColumnName],
  ['email', messages.usersColumnEmail],
  ['groups', messages.usersColumnGroups],
  ['roles', messages.usersColumnRoles],
] as const;

function UsersTable({
  users,
  roleTitle,
  empty,
  sort,
  onSortChange,
  actions,
  selection,
}: UsersProps & { sort: UsersSort; onSortChange: (sort: UsersSort) => void }) {
  const t = useTranslate();
  return (
    <Table
      aria-label={t(messages.sectionUsers)}
      selectionMode="multiple"
      selectionBehavior="toggle"
      selectedKeys={selection.keys}
      onSelectionChange={selection.onChange}
      sortDescriptor={sort}
      onSortChange={({ column, direction }) =>
        onSortChange({ column: column as UsersColumn, direction })
      }
    >
      <TableHeader>
        {COLUMNS.map(([id, label]) => (
          <Column
            key={id}
            id={id}
            isRowHeader={id === 'name'}
            allowsSorting
            resizable={false}
          >
            {t(label)}
          </Column>
        ))}
        <Column id="actions" width={88} resizable={false}>
          {t(messages.usersColumnActions)}
        </Column>
      </TableHeader>
      <TableBody items={users} renderEmptyState={() => empty}>
        {(user) => (
          <Row
            id={user.id}
            href={actions.hrefOf(user.id)}
            textValue={userTitle(user)}
          >
            <Cell>
              <div className="flex flex-col">
                <span className="truncate font-medium">{userTitle(user)}</span>
                {user.fullname && (
                  <span className="truncate text-xs text-quanta-pigeon">
                    {user.username}
                  </span>
                )}
              </div>
            </Cell>
            <Cell>{user.email}</Cell>
            <Cell className="py-2 whitespace-normal">
              <GroupTitles groups={user.groups} />
            </Cell>
            <Cell className="py-2 whitespace-normal">
              <span className="flex flex-wrap gap-1">
                {user.roles.map((assignment) => (
                  <RoleBadge
                    key={assignment.role}
                    assignment={assignment}
                    title={roleTitle(assignment.role)}
                  />
                ))}
              </span>
            </Cell>
            <Cell>
              <UserMenu user={user} actions={actions} />
            </Cell>
          </Row>
        )}
      </TableBody>
    </Table>
  );
}

function UserMenu({
  user,
  actions,
}: {
  user: UserSummary;
  actions: UserActions;
}) {
  const t = useTranslate();
  const label = t(messages.usersActionsFor, { name: userTitle(user) });
  return (
    <MenuTrigger>
      <Button variant="icon" aria-label={label}>
        <MoreoptionsIcon size="sm" aria-hidden />
      </Button>
      <Menu
        aria-label={label}
        onAction={(key) => {
          if (key === 'reset') actions.onReset(user);
          if (key === 'delete') actions.onDelete(user);
        }}
        // The sheet says why.
        disabledKeys={[
          ...(actions.canReset(user) ? [] : ['reset']),
          ...(actions.canDelete(user) ? [] : ['delete']),
        ]}
      >
        <MenuItem id="edit" href={actions.hrefOf(user.id)}>
          {t(messages.usersEdit)}
        </MenuItem>
        <MenuItem id="reset">{t(messages.userPasswordSend)}</MenuItem>
        <MenuSeparator />
        <MenuItem id="delete">{t(messages.userDelete)}</MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

/** The users on a small screen, where a table doesn't fit. */
function UserCards({
  users,
  roleTitle,
  empty,
  actions,
  selection,
}: UsersProps) {
  const t = useTranslate();
  if (!users.length) return <>{empty}</>;
  return (
    <ul
      aria-label={t(messages.sectionUsers)}
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {users.map((user) => (
        <li
          key={user.id}
          className={`
            flex min-h-11 flex-col gap-2 rounded-md border border-solid border-quanta-smoke p-4
            text-sm
          `}
        >
          <span className="flex flex-col wrap-anywhere">
            <span className="flex items-center gap-3">
              <Checkbox
                aria-label={t(messages.bulkSelect, { name: userTitle(user) })}
                isSelected={selection.keys.has(user.id)}
                onChange={(isSelected) => selection.toggle(user.id, isSelected)}
              />
              <Link
                href={actions.hrefOf(user.id)}
                className="inline-flex min-h-11 items-center text-base font-medium"
              >
                {userTitle(user)}
              </Link>
            </span>
            {user.fullname && (
              <span className="text-xs text-quanta-pigeon">
                {user.username}
              </span>
            )}
            {user.email && user.email !== user.username && (
              <span>{user.email}</span>
            )}
          </span>
          {user.groups.length > 0 && (
            <span>
              {t(messages.usersColumnGroups)}:{' '}
              <GroupTitles groups={user.groups} />
            </span>
          )}
          <span className="flex flex-wrap gap-1">
            {user.roles.map((assignment) => (
              <RoleBadge
                key={assignment.role}
                assignment={assignment}
                title={roleTitle(assignment.role)}
                showSource
              />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
