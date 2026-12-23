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
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { MoreoptionsIcon } from '@plone/icons';
import {
  useNavigate,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useMediaQuery } from '../../../shared/useMediaQuery';
import { planGroupsDeletion } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { groupRoleAssignments, groupTitle } from '../../groupForm';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { messages } from '../../messages';
import { usersGroupsHref } from '../../paths';
import { groupAccess, viewerFrom, wouldLockOut } from '../../permissions';
import type {
  GroupSummary,
  RoleAssignment,
  RoleInfo,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRestoreFocus } from '../../useRestoreFocus';
import { useRoleTitle } from '../../useRoleTitle';
import { AddGroupDialog } from '../AddGroupDialog/AddGroupDialog';
import { BulkDialog } from '../BulkActions/BulkDialog';
import { OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { SelectionBar } from '../BulkActions/SelectionBar';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import { useSelection } from '../BulkActions/useSelection';
import { DeleteGroupDialog } from '../DeleteGroupDialog/DeleteGroupDialog';
import { GroupSheet } from '../GroupSheet/GroupSheet';
import { Notice } from '../Notice/Notice';
import { RoleBadge } from '../RoleBadge/RoleBadge';
import {
  arrangeGroups,
  type GroupRow,
  type GroupsColumn,
  type GroupsSort,
} from './groupsTable';

const PAGE = 25;
const NARROW = '(max-width: 640px)';

interface Setup {
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
}

interface GroupsPage {
  items: GroupSummary[];
  mayHaveMore: boolean;
  index: GroupIndex;
  /** The viewer as they are now: changes to groups may change them. */
  viewer: Viewer;
  search: string;
}

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const t = useTranslate();
  const { message, details } = toFailure(error);
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice variant="error" details={[details]}>
        {t(messages.groupsLoadError)} {t(message)}
      </Notice>
      <Button onPress={onRetry}>{t(messages.usersRetry)}</Button>
    </div>
  );
}

export interface GroupsListProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
  /** The group whose sheet is open, from the URL. */
  openId?: string;
}

/**
 * The Groups tab: every group, with its members and roles. "Logged-in users",
 * which Plone manages, stays at the top. With "many groups", nothing is
 * listed (or asked of the backend) before a search. A group's sheet opens
 * over the list.
 */
export function GroupsList(props: GroupsListProps) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const load = useCallback(async (): Promise<Setup> => {
    const [settings, roles] = await Promise.all([
      driver.getSettings(),
      driver.listRoles(),
    ]);
    return { settings, roles };
  }, [driver]);
  const { data, error, reload } = useDriverData(load);

  if (error) return <LoadError error={error} onRetry={() => void reload()} />;
  if (!data) {
    return (
      <p role="status" className="text-sm">
        {t(messages.groupsLoading)}
      </p>
    );
  }
  return <Groups setup={data} {...props} />;
}

function Groups({
  setup,
  viewer,
  basePath,
  openId,
}: GroupsListProps & { setup: Setup }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const driver = useUsersGroupsDriver();
  const isNarrow = useMediaQuery(NARROW);
  const { settings, roles } = setup;
  const roleTitle = useRoleTitle(roles);

  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim());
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
      return { items: [], mayHaveMore: false, index: {}, viewer, search };
    }
    const [page, graph, current] = await Promise.all([
      driver.searchGroups({ search: search || undefined, limit }),
      driver.listGroupGraph(),
      // Plone's own `admin` is outside the site: not found, and in no group.
      driver.getUser(viewer.id).then(viewerFrom, () => viewer),
    ]);
    return {
      ...page,
      index: buildGroupIndex(graph),
      viewer: current,
      search,
    };
  }, [driver, searchFirst, search, limit, viewer]);
  const { data, error, isLoading, reload } = useDriverData(load);
  const current = data?.viewer ?? viewer;

  const rows = useMemo(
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
      ),
    [data, sort, roleTitle, t],
  );
  // A failed "Load more" keeps the groups it had; a failed search doesn't
  // show the ones of the search before.
  const showGroups = !searchFirst && (!error || data?.search === search);

  const hrefOf = (id: string) => usersGroupsHref(basePath, 'groups', id);
  const close = () => navigate(usersGroupsHref(basePath, 'groups'));
  const [isAdding, setIsAdding] = useState(false);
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

  const actions: GroupActions = {
    hrefOf,
    canDelete: (group) => {
      const index = data?.index ?? {};
      return (
        groupAccess(current, group, index).delete &&
        !wouldLockOut(current, { kind: 'deleteGroups', ids: [group.id] }, index)
          .blocked
      );
    },
    onDelete: setToDelete,
  };

  const empty = isLoading ? (
    <p className="p-4 text-sm">{t(messages.groupsLoading)}</p>
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>{t(messages.groupsNoMatches)}</span>
      {searchText && (
        <Button onPress={() => setSearchText('')}>
          {t(messages.usersClear)}
        </Button>
      )}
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
          value={searchText}
          onChange={setSearchText}
          className="w-full max-w-sm"
        />
        <Button
          variant="primary"
          accent
          className="ms-auto"
          onPress={() => setIsAdding(true)}
        >
          {t(messages.groupAdd)}
        </Button>
      </div>

      {searchFirst && (
        <div className="flex flex-col items-center gap-1 px-4 py-10 text-center text-sm">
          <p className="m-0 text-base font-semibold">
            {t(messages.groupsSearchFirst)}
          </p>
          <p className="m-0 text-quanta-pigeon">
            {t(messages.groupsSearchFirstHint)}
          </p>
        </div>
      )}
      {error && !searchFirst && (
        <LoadError error={error} onRetry={() => void reload()} />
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
      {showGroups && (
        <SelectionBar
          count={selection.selected.length}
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
            {t(messages.bulkDeleteGroups)}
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
            selection={selection}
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
              {t(messages.groupsShown, { number: rows.length })}
              {data?.mayHaveMore && <>. {t(messages.usersMayHaveMore)}</>}
            </>
          )}
        </p>
        {showGroups && data?.search === search && data.mayHaveMore && (
          <Button
            isPending={isLoading}
            onPress={() => setMore({ search, limit: limit + PAGE })}
          >
            {t(messages.usersLoadMore)}
          </Button>
        )}
      </div>

      <GroupSheet
        id={openId}
        viewer={viewer}
        roles={roles}
        onClose={close}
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
        onClose={() => setIsAdding(false)}
        viewer={viewer}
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

interface GroupActions {
  hrefOf: (id: string) => string;
  canDelete: (group: GroupRow) => boolean;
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

function Roles({
  assignments,
  roleTitle,
  showSource,
}: {
  assignments: RoleAssignment[];
  roleTitle: (id: string) => string;
  showSource?: boolean;
}) {
  return (
    <span className="flex flex-wrap gap-1">
      {assignments.map((assignment) => (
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
      <TableBody items={groups} renderEmptyState={() => empty}>
        {(group) => (
          <Row
            id={group.id}
            href={actions.hrefOf(group.id)}
            textValue={group.name}
          >
            <Cell>
              <div className="flex flex-col">
                <span className="truncate font-medium">{group.name}</span>
                {group.id !== group.name && (
                  <span className="truncate text-xs text-quanta-pigeon">
                    {group.id}
                  </span>
                )}
              </div>
            </Cell>
            <Cell>{group.email}</Cell>
            <Cell>{group.isSpecial ? '' : group.memberCount}</Cell>
            <Cell className="py-2 whitespace-normal">
              <Roles assignments={group.assignments} roleTitle={roleTitle} />
            </Cell>
            <Cell>
              <GroupMenu group={group} actions={actions} />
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
        // The sheet says why.
        disabledKeys={actions.canDelete(group) ? [] : ['delete']}
      >
        <MenuItem id="edit" href={actions.hrefOf(group.id)}>
          {t(messages.usersEdit)}
        </MenuItem>
        <MenuSeparator />
        <MenuItem id="delete">{t(messages.groupDelete)}</MenuItem>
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
}: GroupsProps) {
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
            flex min-h-11 flex-col gap-2 rounded-md border border-solid border-quanta-smoke p-4
            text-sm
          `}
        >
          <span className="flex flex-col wrap-anywhere">
            <span className="flex items-center gap-3">
              {!group.isSpecial && (
                <Checkbox
                  aria-label={t(messages.bulkSelect, { name: group.name })}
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
            </span>
            {group.id !== group.name && (
              <span className="text-xs text-quanta-pigeon">{group.id}</span>
            )}
            {group.email && <span>{group.email}</span>}
          </span>
          {!group.isSpecial && group.memberCount !== undefined && (
            <span>
              {t(messages.groupsColumnMembers)}: {group.memberCount}
            </span>
          )}
          <Roles
            assignments={group.assignments}
            roleTitle={roleTitle}
            showSource
          />
        </li>
      ))}
    </ul>
  );
}
