import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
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
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useMediaQuery } from '../../../shared/useMediaQuery';
import { planGroupsDeletion } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { groupRoleAssignments, groupTitle } from '../../groupForm';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, counted, messages } from '../../messages';
import { usersGroupsHref } from '../../paths';
import { groupAccess, wouldLockOut } from '../../permissions';
import type {
  GroupSummary,
  RoleInfo,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRestoreFocus } from '../../useRestoreFocus';
import { useRoleTitle } from '../../useRoleTitle';
import { loadViewer } from '../../viewer';
import { AddGroupDialog } from '../AddGroupDialog/AddGroupDialog';
import { BulkDialog } from '../BulkActions/BulkDialog';
import { OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { SelectionBar } from '../BulkActions/SelectionBar';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import { useSelection } from '../BulkActions/useSelection';
import { DeleteGroupDialog } from '../DeleteGroupDialog/DeleteGroupDialog';
import { GroupSheet } from '../GroupSheet/GroupSheet';
import {
  Filters,
  LoadError,
  Loading,
  NARROW,
  ReasonedMenuItem,
  SearchFirst,
} from '../ListParts/ListParts';
import { RoleBadge } from '../RoleBadge/RoleBadge';
import { StatusChip } from '../StatusChip/StatusChip';
import {
  arrangeGroups,
  type GroupRow,
  type GroupsColumn,
  type GroupsSort,
} from './groupsTable';

const PAGE = 25;
/**
 * Every group: plone.restapi answers with all of them anyway, so sorting and
 * the role filter cover them all, and the list shows a page at a time.
 */
const ALL_GROUPS = 10_000;
/** With many groups, a shorter search would find too many. */
const SHORTEST_SEARCH = 2;
/** The Select's key for "no filter": never a role id. */
const ANY = '@any';

interface Setup {
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
}

interface GroupsPage {
  items: GroupSummary[];
  index: GroupIndex;
  /** The viewer as they are now: changes to groups may change them. */
  viewer: Viewer;
  search: string;
}

export interface GroupsListProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
  /** The app's users and groups settings form. */
  settingsHref: string;
  /** The group whose sheet is open, from the URL. */
  openId?: string;
  /** Whether the dialog that adds a group is open: its button is in the panel's header. */
  isAdding: boolean;
  onAddingChange: (isAdding: boolean) => void;
}

/**
 * The Groups tab: every group, with its members and roles. "Logged-in users",
 * which Plone manages, stays at the top. With "many groups", nothing is
 * listed (or asked of the backend) before a search. A group's sheet opens
 * over the list.
 */
export function GroupsList(props: GroupsListProps) {
  const driver = useUsersGroupsDriver();
  const load = useCallback(async (): Promise<Setup> => {
    const [settings, roles] = await Promise.all([
      driver.getSettings(),
      driver.listRoles(),
    ]);
    return { settings, roles };
  }, [driver]);
  const { data, error, reload } = useDriverData(load);

  if (error) {
    return (
      <LoadError
        message={messages.groupsLoadError}
        error={error}
        onRetry={() => void reload()}
      />
    );
  }
  if (!data) return <Loading label={messages.groupsLoading} />;
  return <Groups setup={data} {...props} />;
}

function Groups({
  setup,
  viewer,
  basePath,
  settingsHref,
  openId,
  isAdding,
  onAddingChange,
}: GroupsListProps & { setup: Setup }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const driver = useUsersGroupsDriver();
  const isNarrow = useMediaQuery(NARROW);
  const { settings, roles } = setup;
  const roleTitle = useRoleTitle(roles);

  const [searchText, setSearchText] = useState('');
  const [role, setRole] = useState<string>();
  // On a small screen, the checkboxes only show up when asked for.
  const [isSelecting, setIsSelecting] = useState(false);
  const typed = useDebouncedValue(searchText.trim());
  const search =
    settings.manyGroups && typed.length < SHORTEST_SEARCH ? '' : typed;
  const searchFirst = settings.manyGroups && !search;
  const [sort, setSort] = useState<GroupsSort>({
    column: 'title',
    direction: 'ascending',
  });
  // "Load more" counts for the search it was pressed on.
  const [more, setMore] = useState({ search, limit: PAGE });
  const limit = more.search === search ? more.limit : PAGE;

  const load = useCallback(async (): Promise<GroupsPage> => {
    if (searchFirst) {
      return { items: [], index: {}, viewer, search };
    }
    const loaded = driver.listGroupGraph();
    const [{ items }, graph, current] = await Promise.all([
      driver.searchGroups({ search: search || undefined, limit: ALL_GROUPS }),
      loaded,
      loadViewer(driver, viewer, {
        manyUsers: settings.manyUsers,
        concernsManagers: () =>
          loaded.then((groups) =>
            groups.some(
              ({ roles, memberCount }) =>
                memberCount > 0 && roles.includes('Manager'),
            ),
          ),
      }),
    ]);
    return {
      items,
      index: buildGroupIndex(graph),
      viewer: current,
      search,
    };
  }, [driver, searchFirst, search, viewer, settings.manyUsers]);
  const { data, error, isLoading, reload } = useDriverData(load);
  const current = data?.viewer ?? viewer;

  const matching = useMemo(
    () =>
      arrangeGroups(
        (data?.items ?? []).map((group): GroupRow => {
          const name = groupTitle(group, t);
          const entry = data?.index[group.id];
          return {
            ...group,
            name,
            memberCount: group.memberCount ?? entry?.memberCount,
            assignments: groupRoleAssignments(group.id, data?.index ?? {}),
          };
        }),
        sort,
        roleTitle,
        role,
      ),
    [data, sort, roleTitle, role, t],
  );
  const rows = useMemo(() => matching.slice(0, limit), [matching, limit]);
  const mayHaveMore = rows.length < matching.length;
  // A failed search doesn't show the groups of the search before.
  const showGroups = !searchFirst && (!error || data?.search === search);

  const hrefOf = (id: string) => usersGroupsHref(basePath, 'groups', id);
  const close = () => navigate(usersGroupsHref(basePath, 'groups'));
  const [toDelete, setToDelete] = useState<GroupRow>();
  const list = useRef<HTMLDivElement>(null);
  const restoreFocus = useRestoreFocus(list, hrefOf);

  const selection = useSelection(rows, (group) => !group.isSpecial);
  const [isDeletingSelected, setIsDeletingSelected] = useState(false);
  const bulk = useBulkOutcome((failedIds) => {
    setIsDeletingSelected(false);
    // The ones that failed stay selected.
    selection.select(failedIds);
    void reload();
    restoreFocus('');
  });
  const deletion = planGroupsDeletion(
    selection.selected,
    current,
    data?.index ?? {},
  );
  const selectedNames = Object.fromEntries(
    selection.selected.map(({ id, name }) => [id, name]),
  );

  const index = data?.index ?? {};
  const actions: GroupActions = {
    dependencies: [current, index, roles, bulk.outcome],
    hrefOf,
    isProtected: (group) =>
      groupAccess(current, group, index).reason === 'protectedGroup',
    whyNoMembers: (group) => {
      const { members, reason } = groupAccess(current, group, index);
      if (members) return undefined;
      return t(
        reason && reason !== 'protectedGroup'
          ? REASON_MESSAGES[reason]
          : messages.groupMembersManagerOnly,
      );
    },
    whyNoDelete: (group) => {
      const access = groupAccess(current, group, index);
      if (!access.delete) {
        return t(
          access.reason && access.reason !== 'protectedGroup'
            ? REASON_MESSAGES[access.reason]
            : messages.groupDeleteManagerOnly,
        );
      }
      const check = wouldLockOut(
        current,
        { kind: 'deleteGroups', ids: [group.id] },
        index,
      );
      return check.blocked ? t(REASON_MESSAGES[check.reason]) : undefined;
    },
    marksOf: (group) => {
      const mark = bulk.markOf(group.id);
      return (
        <>
          {groupAccess(current, group, index).reason === 'protectedGroup' && (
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
    onDelete: setToDelete,
  };

  const empty = isLoading ? (
    <Loading label={messages.groupsLoading} />
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>
        {t(
          search && role
            ? messages.groupsNoMatchesBoth
            : search
              ? messages.groupsNoMatchesSearch
              : role
                ? messages.groupsNoMatchesFilters
                : messages.groupsNoMatches,
          { search, filters: role ? roleTitle(role) : '' },
        )}
      </span>
      <span className="flex flex-wrap justify-center gap-2">
        {searchText && (
          <Button size="S" accent onPress={() => setSearchText('')}>
            {t(messages.usersClearSearch)}
          </Button>
        )}
        {role && (
          <Button size="S" onPress={() => setRole(undefined)}>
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
      aria-label={t(messages.sectionGroups)}
      className="flex flex-col gap-4 outline-none"
    >
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          label={t(messages.groupsSearch)}
          placeholder={t(
            // Then Plone searches, and only by id.
            settings.manyGroups
              ? messages.groupsSearchById
              : messages.groupsSearchPlaceholder,
          )}
          value={searchText}
          onChange={setSearchText}
          // The only way in. Under an open sheet it would steal the focus.
          autoFocus={settings.manyGroups && !openId}
          className={isNarrow ? 'w-full' : 'w-full max-w-xs'}
        />
        <Filters isNarrow={isNarrow} count={role ? 1 : 0}>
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
        {isNarrow && showGroups && (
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
      </div>

      {searchFirst && (
        <SearchFirst
          title={t(messages.groupsSearchFirst)}
          settingsHref={settingsHref}
        >
          {t(messages.groupsSearchFirstHint)}
        </SearchFirst>
      )}
      {error && !searchFirst && (
        <LoadError
          message={messages.groupsLoadError}
          error={error}
          onRetry={() => void reload()}
        />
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
      {showGroups && (!isNarrow || isSelecting) && (
        <SelectionBar
          count={selection.selected.length}
          idle={t(messages.bulkIdleGroups)}
          isNarrow={isNarrow}
          onClear={() => {
            selection.select([]);
            restoreFocus('');
          }}
        >
          <Button
            size="S"
            isDisabled={bulk.isRunning}
            onPress={() => setIsDeletingSelected(true)}
          >
            {t(messages.bulkOpen, { action: t(messages.bulkDeleteGroups) })}
          </Button>
        </SelectionBar>
      )}
      {showGroups &&
        (isNarrow ? (
          <GroupCards
            groups={rows}
            roleTitle={roleTitle}
            empty={empty}
            actions={actions}
            selection={isSelecting ? selection : undefined}
          />
        ) : (
          <GroupsTable
            groups={rows}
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
          {showGroups && !isLoading && (
            <>
              {mayHaveMore
                ? t(messages.groupsShownOf, {
                    number: rows.length,
                    total: matching.length,
                  })
                : t(
                    counted(rows.length, {
                      one: messages.groupsShownOne,
                      other: messages.groupsShown,
                    }),
                    { number: rows.length },
                  )}
            </>
          )}
        </p>
        {showGroups && data?.search === search && mayHaveMore && (
          <Button
            accent
            onPress={() => setMore({ search, limit: limit + PAGE })}
          >
            {t(messages.usersLoadMore)}
          </Button>
        )}
      </div>

      <GroupSheet
        id={openId}
        viewer={viewer}
        settings={settings}
        roles={roles}
        onClose={close}
        groupHref={hrefOf}
        onSaved={() => void reload()}
        onDeleted={() => {
          close();
          void reload();
        }}
        onClosed={restoreFocus}
      />
      <BulkDialog
        kind={isDeletingSelected ? 'deleteGroups' : undefined}
        plan={deletion}
        names={selectedNames}
        isRunning={bulk.isRunning}
        onClose={() => setIsDeletingSelected(false)}
        onConfirm={() =>
          void bulk.run({ kind: 'deleteGroups' }, deletion, selectedNames)
        }
      >
        <p className="m-0 text-sm">{t(messages.bulkDeleteGroupsExplanation)}</p>
      </BulkDialog>
      <DeleteGroupDialog
        group={toDelete}
        onClose={() => setToDelete(undefined)}
        onDeleted={(id) => {
          setToDelete(undefined);
          void reload();
          restoreFocus(id);
        }}
      />
      <AddGroupDialog
        isOpen={isAdding}
        onClose={() => onAddingChange(false)}
        viewer={viewer}
        roles={roles}
        onCreated={(id) => {
          onAddingChange(false);
          void reload();
          navigate(hrefOf(id));
        }}
      />
    </div>
  );
}

interface GroupActions {
  /** What the rows show besides the group: the table keeps them otherwise. */
  dependencies: readonly unknown[];
  hrefOf: (id: string) => string;
  isProtected: (group: GroupRow) => boolean;
  /** `undefined` when it can be done. */
  whyNoMembers: (group: GroupRow) => string | undefined;
  whyNoDelete: (group: GroupRow) => string | undefined;
  /** What sets the row apart, next to the title. */
  marksOf: (group: GroupRow) => ReactNode;
  onDelete: (group: GroupRow) => void;
}

interface GroupsProps {
  groups: GroupRow[];
  roleTitle: (id: string) => string;
  empty: ReactNode;
  actions: GroupActions;
  selection: ReturnType<typeof useSelection<GroupRow>>;
}

const COLUMNS = [
  ['title', messages.groupsColumnTitle],
  ['email', messages.usersColumnEmail],
  ['members', messages.groupsColumnMembers],
  ['roles', messages.usersColumnRoles],
] as const;

function GroupRoles({
  group,
  roleTitle,
  showSource,
}: {
  group: GroupRow;
  roleTitle: (id: string) => string;
  showSource?: boolean;
}) {
  const t = useTranslate();
  if (group.isSpecial) {
    return (
      <span className="text-quanta-pigeon">
        {t(messages.groupsRolesNotReported)}
      </span>
    );
  }
  if (!group.assignments.length) return <>—</>;
  return (
    <span className="flex flex-wrap gap-1">
      {group.assignments.map((assignment) => (
        <RoleBadge
          key={assignment.role}
          assignment={assignment}
          title={roleTitle(assignment.role)}
          showSource={showSource}
        />
      ))}
    </span>
  );
}

function GroupsTable({
  groups,
  roleTitle,
  empty,
  sort,
  onSortChange,
  actions,
  selection,
}: GroupsProps & {
  sort: GroupsSort;
  onSortChange: (sort: GroupsSort) => void;
}) {
  const t = useTranslate();
  return (
    <Table
      aria-label={t(messages.sectionGroups)}
      selectionMode="multiple"
      selectionBehavior="toggle"
      selectedKeys={selection.keys}
      onSelectionChange={selection.onChange}
      disabledKeys={groups
        .filter((group) => group.isSpecial)
        .map(({ id }) => id)}
      disabledBehavior="selection"
      sortDescriptor={sort}
      onSortChange={({ column, direction }) =>
        onSortChange({ column: column as GroupsColumn, direction })
      }
    >
      <TableHeader>
        {COLUMNS.map(([id, label]) => (
          <Column
            key={id}
            id={id}
            isRowHeader={id === 'title'}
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
        items={groups}
        dependencies={actions.dependencies}
        renderEmptyState={() => empty}
      >
        {(group) => (
          <Row
            id={group.id}
            href={actions.hrefOf(group.id)}
            textValue={group.name}
          >
            <Cell className="py-2 whitespace-normal">
              <div className="flex flex-col gap-0.5 wrap-anywhere">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{group.name}</span>
                  {actions.marksOf(group)}
                </span>
                {group.id !== group.name && (
                  <span className="font-mono text-xs opacity-70">
                    {group.id}
                  </span>
                )}
              </div>
            </Cell>
            <Cell>{group.email || '—'}</Cell>
            <Cell className="tabular-nums">
              {group.isSpecial ? t(messages.groupsEveryone) : group.memberCount}
            </Cell>
            <Cell className="py-2 whitespace-normal">
              <GroupRoles group={group} roleTitle={roleTitle} />
            </Cell>
            <Cell>
              {/* Plone manages it: there's only its sheet, by its row. */}
              {!group.isSpecial && (
                <GroupMenu group={group} actions={actions} />
              )}
            </Cell>
          </Row>
        )}
      </TableBody>
    </Table>
  );
}

function GroupMenu({
  group,
  actions,
}: {
  group: GroupRow;
  actions: GroupActions;
}) {
  const t = useTranslate();
  const label = t(messages.usersActionsFor, { name: group.name });
  return (
    <MenuTrigger>
      <Button variant="icon" aria-label={label}>
        <MoreoptionsIcon size="sm" aria-hidden />
      </Button>
      <Menu
        aria-label={label}
        onAction={(key) => key === 'delete' && actions.onDelete(group)}
      >
        <MenuItem id="edit" href={actions.hrefOf(group.id)}>
          {t(
            actions.isProtected(group)
              ? messages.usersView
              : messages.usersEdit,
          )}
        </MenuItem>
        <ReasonedMenuItem
          id="members"
          href={actions.hrefOf(group.id)}
          label={t(messages.groupsManageMembers)}
          reason={actions.whyNoMembers(group)}
        />
        <MenuSeparator />
        <ReasonedMenuItem
          id="delete"
          label={t(messages.usersDelete)}
          reason={actions.whyNoDelete(group)}
        />
      </Menu>
    </MenuTrigger>
  );
}

/** The groups on a small screen, where a table doesn't fit. */
function GroupCards({
  groups,
  roleTitle,
  empty,
  actions,
  selection,
}: Omit<GroupsProps, 'selection'> & {
  /** Left out until selecting is turned on. */
  selection?: GroupsProps['selection'];
}) {
  const t = useTranslate();
  if (!groups.length) return <>{empty}</>;
  return (
    <ul
      aria-label={t(messages.sectionGroups)}
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {groups.map((group) => (
        <li
          key={group.id}
          className={`
            flex min-h-11 flex-col gap-2 rounded-md border border-solid border-quanta-silver p-4
            text-sm
          `}
        >
          <span className="flex flex-col wrap-anywhere">
            <span className="-my-2 flex items-center gap-3">
              {selection && !group.isSpecial && (
                <Checkbox
                  aria-label={t(messages.bulkSelect, { name: group.name })}
                  className="-me-5 min-h-11 min-w-11"
                  isSelected={selection.keys.has(group.id)}
                  onChange={(isSelected) =>
                    selection.toggle(group.id, isSelected)
                  }
                />
              )}
              <Link
                href={actions.hrefOf(group.id)}
                className="inline-flex min-h-11 items-center text-base font-medium"
              >
                {group.name}
              </Link>
              {actions.marksOf(group)}
            </span>
            {group.id !== group.name && (
              <span className="font-mono text-xs opacity-70">{group.id}</span>
            )}
            {group.email && <span>{group.email}</span>}
          </span>
          {!group.isSpecial && group.memberCount !== undefined && (
            <span>
              {t(messages.groupsColumnMembers)}: {group.memberCount}
            </span>
          )}
          <GroupRoles group={group} roleTitle={roleTitle} showSource />
        </li>
      ))}
    </ul>
  );
}
