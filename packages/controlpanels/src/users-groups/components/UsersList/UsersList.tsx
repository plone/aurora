import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import { LockIcon, MoreoptionsIcon } from '@plone/icons';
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
import { REASON_MESSAGES, counted, messages } from '../../messages';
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
import { useViewer } from '../../useViewer';
import { AddUserDialog } from '../AddUserDialog/AddUserDialog';
import { OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { BULK_LABELS } from '../BulkActions/bulkTexts';
import { SelectionBar } from '../BulkActions/SelectionBar';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import {
  UsersBulkDialog,
  type UsersBulkKind,
} from '../BulkActions/UsersBulkDialog';
import { useSelection } from '../BulkActions/useSelection';
import { CsvImportDialog } from '../CsvImportDialog/CsvImportDialog';
import { DeleteUserDialog } from '../DeleteUserDialog/DeleteUserDialog';
import { GroupFilter } from '../GroupFilter/GroupFilter';
import {
  Filters,
  LoadError,
  Loading,
  NARROW,
  ReasonedMenuItem,
  SearchFirst,
} from '../ListParts/ListParts';
import { LockedReason } from '../LockedReason/LockedReason';
import { Notice } from '../Notice/Notice';
import { RoleBadge } from '../RoleBadge/RoleBadge';
import { StatusChip } from '../StatusChip/StatusChip';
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
/** Every user, to filter by role: only without "many users". */
const ALL_USERS = 10_000;
const GROUPS_SHOWN = 2;
/** With many users, a shorter search would find too many. */
const SHORTEST_SEARCH = 2;
/** The Select's key for "no filter": never a group or role id. */
const ANY = '@any';

interface Setup {
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** The groups to filter by. Left out with many groups. */
  groups?: GroupRef[];
}

interface UsersPage extends PrincipalPage<UserSummary> {
  /** The search and filters the page is for. */
  query: string;
}

export interface UsersListProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
  /** The app's users and groups settings form. */
  settingsHref: string;
  /** The user whose sheet is open, from the URL. */
  openId?: string;
  /** Whether the dialog that adds a user is open: its button is in the panel's header. */
  isAdding: boolean;
  onAddingChange: (isAdding: boolean) => void;
}

/**
 * The Users tab: every user, with search, filters by group and role, and
 * where each role comes from. With "many users", nothing is listed (or asked
 * of the backend) before a search or a group is chosen. A user's sheet opens over the list, which
 * stays as it was.
 */
export function UsersList(props: UsersListProps) {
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

  if (error) {
    return (
      <LoadError
        message={messages.usersLoadError}
        error={error}
        onRetry={() => void reload()}
      />
    );
  }
  if (!data) return <Loading label={messages.usersLoading} />;
  return <Users setup={data} {...props} />;
}

function Users({
  setup,
  viewer: loggedIn,
  basePath,
  settingsHref,
  openId,
  isAdding,
  onAddingChange,
}: UsersListProps & { setup: Setup }) {
  const t = useTranslate();
  const notify = useNotify();
  const navigate = useNavigate();
  const driver = useUsersGroupsDriver();
  const isNarrow = useMediaQuery(NARROW);
  const { settings, roles, groups } = setup;
  const [viewer, reloadViewer] = useViewer(loggedIn, settings);

  const [searchText, setSearchText] = useState('');
  const [group, setGroup] = useState<string>();
  const [role, setRole] = useState<string>();
  const [sort, setSort] = useState<UsersSort>({
    column: 'name',
    direction: 'ascending',
  });
  /** Counts how often the filters were cleared, to empty the group's field too. */
  const [clears, setClears] = useState(0);
  // On a small screen, the checkboxes only show up when asked for.
  const [isSelecting, setIsSelecting] = useState(false);
  const typed = useDebouncedValue(searchText.trim());
  const search =
    settings.manyUsers && typed.length < SHORTEST_SEARCH ? '' : typed;
  const searchFirst = settings.manyUsers && !search && !group;
  // The users just added are shown first, wherever they would be.
  const [createdIds, setCreatedIds] = useState<string[]>([]);
  const [incomplete, setIncomplete] = useState<{
    id: string;
    name: string;
    notAddedTo: string;
  }>();

  // plone.restapi doesn't filter by role, so the list does. It needs every
  // user then, or it would say that nobody has a role that only users further
  // down have. With "many users" that's too many: it says how many it checked.
  const checksAll = !!role && !settings.manyUsers;

  // "Load more" counts for the search and filters it was pressed on.
  const query = JSON.stringify([search, group, checksAll]);
  const [more, setMore] = useState({ query, limit: PAGE });
  const limit = more.query === query ? more.limit : PAGE;
  const asked = checksAll ? ALL_USERS : limit;

  const load = useCallback(async (): Promise<UsersPage> => {
    if (searchFirst) return { items: [], mayHaveMore: false, query };
    const page = await driver.searchUsers({
      search: search || undefined,
      groups: group ? [group] : undefined,
      limit: asked,
    });
    const missing = createdIds
      .filter((id) => !page.items.some((user) => user.id === id))
      .slice(0, PAGE);
    const created = await Promise.all(
      missing.map((id) => driver.getUser(id).catch(() => undefined)),
    );
    page.items = [...created.filter((user) => !!user), ...page.items];
    return { ...page, query };
  }, [driver, searchFirst, search, group, asked, query, createdIds]);
  const { data, error, isLoading, reload: reloadUsers } = useDriverData(load);
  const reload = async () => {
    await Promise.all([reloadUsers(), reloadViewer()]);
  };

  const roleTitle = useRoleTitle(roles);

  const matching = useMemo(
    () =>
      arrangeUsers(data?.items ?? [], {
        role,
        sort,
        roleTitle,
        first: createdIds,
      }),
    [data?.items, role, sort, roleTitle, createdIds],
  );
  const users = useMemo(
    () => (checksAll ? matching.slice(0, limit) : matching),
    [checksAll, matching, limit],
  );
  const mayHaveMore = !!data?.mayHaveMore || users.length < matching.length;
  // A failed "Load more" keeps the users it had; a failed search doesn't show
  // the ones of the search before.
  const showUsers = !searchFirst && (!error || data?.query === query);
  const unresolved = users.some((user) => !user.rolesResolved);

  const hrefOf = (id: string) => usersGroupsHref(basePath, 'users', id);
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
  // Bulk actions skip them, but they count as selected.
  const protectedNames = selection.selected
    .filter((user) => !userAccess(viewer, user).edit)
    .map(userTitle);
  const protectedId = useId();

  const actions: UserActions = {
    dependencies: [viewer, roles, createdIds, bulk.outcome],
    hrefOf,
    canEdit: (user) => userAccess(viewer, user).edit,
    hasReset: !!driver.resetPassword,
    whyNoReset: (user) => {
      const { credentials, reason } = userAccess(viewer, user);
      if (!credentials) {
        return t(
          reason && reason !== 'protectedUser'
            ? REASON_MESSAGES[reason]
            : messages.userPasswordManagerOnly,
        );
      }
      return user.email ? undefined : t(messages.userPasswordNoEmail);
    },
    whyNoDelete: (user) => {
      const access = userAccess(viewer, user);
      if (access.delete) return undefined;
      return t(
        access.reason && access.reason !== 'protectedUser'
          ? REASON_MESSAGES[access.reason]
          : messages.userDeleteManagerOnly,
      );
    },
    marksOf: (user) => {
      const mark = bulk.markOf(user.id);
      return (
        <>
          {createdIds.includes(user.id) && (
            <StatusChip color="blue">{t(messages.usersNew)}</StatusChip>
          )}
          {user.id === viewer.id && (
            <StatusChip>{t(messages.userYou)}</StatusChip>
          )}
          {userAccess(viewer, user).reason === 'protectedUser' && (
            <StatusChip icon={LockIcon}>
              {t(messages.usersProtected)}
            </StatusChip>
          )}
          {mark === 'failed' && (
            <StatusChip color="red">{t(messages.bulkNotUpdated)}</StatusChip>
          )}
          {mark === 'skipped' && (
            <StatusChip>{t(messages.bulkSkippedMark)}</StatusChip>
          )}
        </>
      );
    },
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

  const filters = [
    group && (groups?.find(({ id }) => id === group)?.title ?? group),
    role && roleTitle(role),
  ].filter((title): title is string => !!title);
  const status = !mayHaveMore
    ? t(
        counted(users.length, {
          one: messages.usersShownOne,
          other: messages.usersShown,
        }),
        { number: users.length },
      )
    : data?.mayHaveMore
      ? t(role ? messages.usersRoleMayHaveMore : messages.usersMayHaveMore, {
          number: users.length,
          total: data.items.length,
        })
      : t(messages.usersShownOf, {
          number: users.length,
          total: matching.length,
        });
  const empty = isLoading ? (
    <Loading label={messages.usersLoading} />
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>
        {t(
          role && mayHaveMore
            ? messages.usersNoMatchesLoaded
            : search && filters.length
              ? messages.usersNoMatchesBoth
              : search
                ? messages.usersNoMatchesSearch
                : filters.length
                  ? messages.usersNoMatchesFilters
                  : messages.usersNoMatches,
          {
            search,
            filters: filters.join(', '),
            number: data?.items.length ?? 0,
          },
        )}
      </span>
      <span className="flex flex-wrap justify-center gap-2">
        {searchText && (
          <Button size="S" accent onPress={() => setSearchText('')}>
            {t(messages.usersClearSearch)}
          </Button>
        )}
        {filters.length > 0 && (
          <Button
            size="S"
            onPress={() => {
              setGroup(undefined);
              setRole(undefined);
              setClears(clears + 1);
            }}
          >
            {t(messages.usersClearFilters)}
          </Button>
        )}
      </span>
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
          placeholder={t(messages.usersSearchPlaceholder)}
          value={searchText}
          onChange={setSearchText}
          // The only way in. Under an open sheet it would steal the focus.
          autoFocus={settings.manyUsers && !openId}
          className={isNarrow ? 'w-full' : 'w-full max-w-xs'}
        />
        <Filters isNarrow={isNarrow} count={filters.length}>
          <GroupFilter
            // Clearing the filters also clears what was typed.
            key={clears}
            value={group}
            onChange={setGroup}
            groups={groups}
          />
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
        </Filters>
        {isNarrow && showUsers && (
          <Button
            className="min-h-11"
            onPress={() => {
              setIsSelecting(!isSelecting);
              if (isSelecting) selection.select([]);
            }}
          >
            {t(isSelecting ? messages.bulkStop : messages.bulkStart)}
          </Button>
        )}
        <div className="ms-auto flex flex-wrap gap-2">
          {driver.exportUsersCsv && (
            <Button
              accent
              isPending={isExporting}
              aria-describedby={exportHelpId}
              onPress={() => void onExport()}
            >
              {t(messages.csvExport)}
            </Button>
          )}
          {driver.importUsersCsv && (
            <Button accent onPress={() => setIsImporting(true)}>
              {t(messages.csvImport)}
            </Button>
          )}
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
        <SearchFirst
          title={t(messages.usersSearchFirst)}
          settingsHref={settingsHref}
        >
          {t(messages.usersSearchFirstHint)}
        </SearchFirst>
      )}
      {error && !searchFirst && (
        <LoadError
          message={messages.usersLoadError}
          error={error}
          onRetry={() => void reload()}
        />
      )}
      {incomplete && (
        <Notice
          variant="warning"
          title={t(messages.userCreatedGroupsTitle, {
            groups: incomplete.notAddedTo,
          })}
          onDismiss={() => {
            setIncomplete(undefined);
            restoreFocus('');
          }}
          actions={
            <Button
              size="S"
              accent
              onPress={() => navigate(hrefOf(incomplete.id))}
            >
              {t(messages.userCreatedOpen, { name: incomplete.name })}
            </Button>
          }
        >
          {t(messages.userCreatedGroupsError, { name: incomplete.name })}
        </Notice>
      )}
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
      {showUsers && (!isNarrow || isSelecting) && (
        <SelectionBar
          count={selection.selected.length}
          idle={t(messages.bulkIdleUsers)}
          isNarrow={isNarrow}
          onClear={() => {
            selection.select([]);
            restoreFocus('');
          }}
        >
          {(isNarrow ? BULK_MAIN_NARROW : BULK_MAIN).map((kind) => (
            <Button
              key={kind}
              size="S"
              isDisabled={bulk.isRunning}
              onPress={() => setBulkKind(kind)}
            >
              {t(messages.bulkOpen, { action: t(BULK_LABELS[kind]) })}
            </Button>
          ))}
          <MenuTrigger>
            <Button size="S" isDisabled={bulk.isRunning}>
              {t(messages.bulkMore)}
            </Button>
            <Menu
              aria-label={t(messages.bulkMore)}
              onAction={(key) => setBulkKind(key as UsersBulkKind)}
            >
              {isNarrow && (
                <MenuItem id="removeFromGroup">
                  {t(messages.bulkOpen, {
                    action: t(messages.bulkRemoveFromGroup),
                  })}
                </MenuItem>
              )}
              <MenuItem id="removeRole">
                {t(messages.bulkOpen, { action: t(messages.bulkRemoveRole) })}
              </MenuItem>
              {driver.resetPasswords && (
                <MenuItem id="resetPassword">
                  {t(messages.bulkResetPassword)}
                </MenuItem>
              )}
              <MenuSeparator />
              <MenuItem id="deleteUsers">
                {t(messages.bulkOpen, { action: t(messages.bulkDeleteUsers) })}
              </MenuItem>
            </Menu>
          </MenuTrigger>
        </SelectionBar>
      )}
      {showUsers && protectedNames.length > 0 && (
        <LockedReason id={protectedId}>
          {t(messages.bulkProtected, { names: protectedNames.join(', ') })}
        </LockedReason>
      )}
      {showUsers &&
        (isNarrow ? (
          <UserCards
            users={users}
            roleTitle={roleTitle}
            empty={empty}
            actions={actions}
            selection={isSelecting ? selection : undefined}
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
            describedBy={protectedNames.length ? protectedId : undefined}
          />
        ))}

      {/* Always there, so screen readers announce what changes in it. */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p role="status" className="m-0 text-quanta-pigeon">
          {showUsers && !isLoading && <>{status}</>}
        </p>
        {showUsers && data?.query === query && mayHaveMore && (
          <Button
            accent
            isPending={isLoading}
            onPress={() => setMore({ query, limit: limit + PAGE })}
          >
            {t(messages.usersLoadMore)}
          </Button>
        )}
      </div>

      <UserSheet
        id={openId}
        viewer={loggedIn}
        settings={settings}
        roles={roles}
        groupHref={(id) => usersGroupsHref(basePath, 'groups', id)}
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
        viewer={loggedIn}
        settings={settings}
        roles={roles}
        isRunning={bulk.isRunning}
        onClose={() => setBulkKind(undefined)}
        onRun={(...change) => void bulk.run(...change)}
      />
      <DeleteUserDialog
        user={toDelete && { id: toDelete.id, name: userTitle(toDelete) }}
        viewer={viewer}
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
        onShowUsers={(ids) => {
          setIsImporting(false);
          // They would hide some.
          setRole(undefined);
          setCreatedIds(ids);
        }}
        onImported={() => void reload()}
      />
      <AddUserDialog
        isOpen={isAdding}
        onClose={() => onAddingChange(false)}
        viewer={viewer}
        settings={settings}
        roles={roles}
        onCreated={(user) => {
          onAddingChange(false);
          setCreatedIds([user.id]);
          const { id, name, notAddedTo } = user;
          setIncomplete(notAddedTo ? { id, name, notAddedTo } : undefined);
        }}
      />
    </div>
  );
}

const BULK_MAIN = ['addToGroup', 'removeFromGroup', 'addRole'] as const;
/** On a small screen the bar covers the list, so it has fewer. */
const BULK_MAIN_NARROW = ['addToGroup', 'addRole'] as const;

interface UserActions {
  /** What the rows show besides the user: the table keeps them otherwise. */
  dependencies: readonly unknown[];
  hrefOf: (id: string) => string;
  canEdit: (user: UserSummary) => boolean;
  /** Whether the site can send password resets. */
  hasReset: boolean;
  /** `undefined` when it can be done. */
  whyNoReset: (user: UserSummary) => string | undefined;
  whyNoDelete: (user: UserSummary) => string | undefined;
  /** What sets the row apart, next to the name. */
  marksOf: (user: UserSummary) => ReactNode;
  onReset: (user: UserSummary) => void;
  onDelete: (user: UserSummary) => void;
}

interface UsersProps {
  users: UserSummary[];
  roleTitle: (id: string) => string;
  empty: ReactNode;
  actions: UserActions;
  selection: ReturnType<typeof useSelection<UserSummary>>;
}

/** The first groups by title, and how many more there are. */
function GroupTitles({ groups }: { groups: GroupRef[] }) {
  const t = useTranslate();
  const rest = groups.length - GROUPS_SHOWN;
  if (!groups.length) return <>—</>;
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
  describedBy,
}: UsersProps & {
  sort: UsersSort;
  onSortChange: (sort: UsersSort) => void;
  describedBy?: string;
}) {
  const t = useTranslate();
  return (
    <Table
      aria-label={t(messages.sectionUsers)}
      aria-describedby={describedBy}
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
      <TableBody
        items={users}
        dependencies={actions.dependencies}
        renderEmptyState={() => empty}
      >
        {(user) => (
          <Row
            id={user.id}
            href={actions.hrefOf(user.id)}
            textValue={userTitle(user)}
          >
            <Cell className="py-2 whitespace-normal">
              <div className="flex flex-col gap-0.5 wrap-anywhere">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{userTitle(user)}</span>
                  {actions.marksOf(user)}
                </span>
                {user.fullname && (
                  <span className="font-mono text-xs opacity-70">
                    {user.username}
                  </span>
                )}
              </div>
            </Cell>
            <Cell>{user.email || '—'}</Cell>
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
      >
        <MenuItem id="edit" href={actions.hrefOf(user.id)}>
          {t(actions.canEdit(user) ? messages.usersEdit : messages.usersView)}
        </MenuItem>
        {actions.hasReset && (
          <ReasonedMenuItem
            id="reset"
            label={t(messages.bulkResetPassword)}
            reason={actions.whyNoReset(user)}
          />
        )}
        <MenuSeparator />
        <ReasonedMenuItem
          id="delete"
          label={t(messages.usersDelete)}
          reason={actions.whyNoDelete(user)}
        />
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
}: Omit<UsersProps, 'selection'> & {
  /** Left out until selecting is turned on. */
  selection?: UsersProps['selection'];
}) {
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
            flex min-h-11 flex-col gap-2 rounded-md border border-solid border-quanta-silver p-4
            text-sm
          `}
        >
          <span className="flex flex-col wrap-anywhere">
            <span className="-my-2 flex items-center gap-3">
              {selection && (
                <Checkbox
                  aria-label={t(messages.bulkSelect, { name: userTitle(user) })}
                  className="-me-5 min-h-11 min-w-11"
                  isSelected={selection.keys.has(user.id)}
                  onChange={(isSelected) =>
                    selection.toggle(user.id, isSelected)
                  }
                />
              )}
              <Link
                href={actions.hrefOf(user.id)}
                className="inline-flex min-h-11 items-center text-base font-medium"
              >
                {userTitle(user)}
              </Link>
              {actions.marksOf(user)}
            </span>
            {user.fullname && (
              <span className="font-mono text-xs opacity-70">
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
