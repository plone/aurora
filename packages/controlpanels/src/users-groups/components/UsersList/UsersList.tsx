import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  Cell,
  Column,
  Row,
  SearchField,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useMediaQuery } from '../../../shared/useMediaQuery';
import { useUsersGroupsDriver } from '../../driver';
import { messages, roleMessage } from '../../messages';
import type {
  GroupRef,
  PrincipalPage,
  RoleInfo,
  UserSummary,
  UsersGroupsSettings,
} from '../../types';
import { RoleBadge } from '../RoleBadge/RoleBadge';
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

/**
 * The Users tab: every user, with search, filters by group and role, and
 * where each role comes from. With "many users", nothing is listed (or asked
 * of the backend) before a search.
 */
export function UsersList() {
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
  return <Users setup={data} />;
}

function Users({ setup }: { setup: Setup }) {
  const t = useTranslate();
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

  const roleTitle = useMemo(() => {
    const titles = new Map(roles.map(({ id, title }) => [id, title]));
    return (id: string) => {
      const message = roleMessage(id);
      return message ? t(message) : (titles.get(id) ?? id);
    };
  }, [roles, t]);

  const users = useMemo(
    () => arrangeUsers(data?.items ?? [], { role, sort, roleTitle }),
    [data?.items, role, sort, roleTitle],
  );
  // A failed "Load more" keeps the users it had; a failed search doesn't show
  // the ones of the search before.
  const showUsers = !searchFirst && (!error || data?.query === query);
  const unresolved = users.some((user) => !user.rolesResolved);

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
    <div className="flex flex-col gap-4">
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
      {showUsers &&
        (isNarrow ? (
          <UserCards users={users} roleTitle={roleTitle} empty={empty} />
        ) : (
          <UsersTable
            users={users}
            roleTitle={roleTitle}
            sort={sort}
            onSortChange={setSort}
            empty={empty}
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
    </div>
  );
}

interface UsersProps {
  users: UserSummary[];
  roleTitle: (id: string) => string;
  empty: React.ReactNode;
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
}: UsersProps & { sort: UsersSort; onSortChange: (sort: UsersSort) => void }) {
  const t = useTranslate();
  return (
    <Table
      aria-label={t(messages.sectionUsers)}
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
      </TableHeader>
      <TableBody items={users} renderEmptyState={() => empty}>
        {(user) => (
          <Row id={user.id} textValue={userTitle(user)}>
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
          </Row>
        )}
      </TableBody>
    </Table>
  );
}

/** The users on a small screen, where a table doesn't fit. */
function UserCards({ users, roleTitle, empty }: UsersProps) {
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
            <span className="text-base font-medium">{userTitle(user)}</span>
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
