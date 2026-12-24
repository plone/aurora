import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Button,
  SearchField,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useMediaQuery } from '../../../shared/useMediaQuery';
import { planUsers, type UsersBulkAction } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, counted, messages } from '../../messages';
import { usersGroupsHref } from '../../paths';
import { afterChange, groupAccess, type AccessReason } from '../../permissions';
import type {
  RoleInfo,
  UserSummary,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { loadViewer } from '../../viewer';
import { isPseudoRole } from '../../constants';
import { BulkDialog } from '../BulkActions/BulkDialog';
import { OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import {
  Filters,
  LoadError,
  Loading,
  NARROW,
  SearchFirst,
} from '../ListParts/ListParts';
import { Notice } from '../Notice/Notice';
import { arrangeUsers, userTitle } from '../UsersList/usersTable';
import { GroupFilter } from '../GroupFilter/GroupFilter';
import { GroupSidebar } from './GroupSidebar';
import { Legend } from './Legend';
import { PermissionGrid, type GridCell } from './PermissionGrid';
import { PermissionList } from './PermissionList';
import {
  matrixGroups,
  membershipCells,
  readFilters,
  unsettled,
  withChanges,
  writeFilters,
  type MatrixFilters,
} from './matrix';
import {
  useMembershipChanges,
  type ChangeSettled,
} from './useMembershipChanges';

/** The reasons that are about the group, not the user. */
const GROUP_REASONS: AccessReason[] = [
  'protectedGroup',
  'grantsManager',
  'specialGroup',
  'loop',
  'unknownGroup',
];

const PAGE = 25;
/** More columns than these are hard to find one's way in, and slow. */
const GROUPS_PAGE = 25;
/** Next to the matrix, the groups need this much room. */
const WIDE = '(min-width: 1024px)';
/** With many users, a shorter search would find too many. */
const SHORTEST_SEARCH = 2;

interface Setup {
  settings: UsersGroupsSettings;
  roles: RoleInfo[];
  /** Every group. With many groups, it's read with the first users. */
  index?: GroupIndex;
}

interface MatrixPage {
  users: UserSummary[];
  mayHaveMore: boolean;
  index: GroupIndex;
  /** The viewer as they are now: what they change may change them. */
  viewer: Viewer;
  /** The search and group the page is for. */
  query: string;
  /** The last change it has (see `useMembershipChanges`). */
  version: number;
}

export interface MembershipMatrixProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
  /** The app's users and groups settings form. */
  settingsHref: string;
}

/**
 * The Memberships tab: which users are in which groups, changed cell by cell,
 * and which roles they have. With "many users" or "many groups", nothing is
 * listed (or asked of the backend) before a search. The filters are in the
 * URL.
 */
export function MembershipMatrix(props: MembershipMatrixProps) {
  const driver = useUsersGroupsDriver();
  const load = useCallback(async (): Promise<Setup> => {
    const [settings, roles] = await Promise.all([
      driver.getSettings(),
      driver.listRoles(),
    ]);
    if (settings.manyGroups) return { settings, roles };
    const index = buildGroupIndex(await driver.listGroupGraph());
    return { settings, roles, index };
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
  // Only from here on in the browser: the filters come from the URL.
  return <Matrix setup={data} {...props} />;
}

function Matrix({
  setup,
  viewer,
  basePath,
  settingsHref,
}: MembershipMatrixProps & { setup: Setup }) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const { settings, roles } = setup;
  const { manyUsers, manyGroups } = settings;

  const [filters, setFilters] = useState(() =>
    readFilters(window.location.search),
  );
  const { group, onlyTheirs, mode } = filters;
  const set = (change: Partial<MatrixFilters>) =>
    setFilters((current) => ({ ...current, ...change }));
  const typed = useDebouncedValue(filters.search.trim());
  const isNarrow = useMediaQuery(NARROW);
  const isWide = useMediaQuery(WIDE);
  const search = manyUsers && typed.length < SHORTEST_SEARCH ? '' : typed;
  const groupSearch = useDebouncedValue(filters.groupSearch.trim());
  useEffect(() => {
    // In place: a search isn't a page to go back to, and the app has nothing
    // to load for it. The router's own state stays.
    const { pathname, search: query, hash } = window.location;
    const next = writeFilters(query, {
      search,
      group,
      groupSearch,
      onlyTheirs,
      mode,
    });
    if (next !== query) {
      window.history.replaceState(
        window.history.state,
        '',
        pathname + next + hash,
      );
    }
  }, [search, group, groupSearch, onlyTheirs, mode]);

  const filterFirst = (manyUsers || manyGroups) && !search && !group;
  const query = JSON.stringify([search, group]);
  // "Load more" counts for the search and group it was pressed on.
  const [more, setMore] = useState({ query, limit: PAGE });
  const limit = more.query === query ? more.limit : PAGE;
  const modeId = useId();
  const [clears, setClears] = useState(0);
  const [groupLimit, setGroupLimit] = useState(GROUPS_PAGE);

  // The graph is read once: who is in a group doesn't change its roles.
  const index = useRef(setup.index);
  const reloadLater = useRef<() => void>(() => {});
  const [announcement, setAnnouncement] = useState('');

  const titleOf = (id: string) => index.current?.[id]?.title ?? id;
  const nameOf = (id: string) => {
    const user = data?.users.find((item) => item.id === id);
    return user ? userTitle(user) : id;
  };
  const { changes, change, version, failed, retryFailed, dismissFailed } =
    useMembershipChanges({
      onSettled: ({ userId, groupId, isMember, failure }: ChangeSettled) => {
        const names = { name: nameOf(userId), group: titleOf(groupId) };
        if (!failure) {
          setAnnouncement(
            t(
              isMember ? messages.groupMemberAdded : messages.matrixRemoved,
              names,
            ),
          );
          return undefined;
        }
        const title = t(
          isMember ? messages.matrixAddError : messages.matrixRemoveError,
          names,
        );
        // A notice above the matrix lists the ones that failed.
        return `${title} ${t(failure.message)}`;
      },
      onIdle: () => reloadLater.current(),
    });

  const load = useCallback(async (): Promise<MatrixPage> => {
    // Before asking: what is saved from now on may not be in the answer.
    const page = { query, version: version.current };
    if (filterFirst) {
      return { ...page, users: [], mayHaveMore: false, index: {}, viewer };
    }
    const [found, graph, current] = await Promise.all([
      driver.searchUsers({
        search: search || undefined,
        groups: group ? [group] : undefined,
        limit,
      }),
      index.current ?? driver.listGroupGraph().then(buildGroupIndex),
      loadViewer(driver, viewer, { manyUsers }),
    ]);
    index.current = graph;
    return {
      ...page,
      users: found.items,
      mayHaveMore: found.mayHaveMore,
      index: graph,
      viewer: current,
    };
  }, [
    driver,
    filterFirst,
    search,
    group,
    limit,
    query,
    viewer,
    version,
    manyUsers,
  ]);
  const { data, error, isLoading, reload } = useDriverData(load);
  useEffect(() => {
    reloadLater.current = () => void reload();
  }, [reload]);

  const [toConfirm, setToConfirm] =
    useState<Extract<UsersBulkAction, { groupId: string }>>();
  const bulk = useBulkOutcome(() => {
    setToConfirm(undefined);
    void reload();
  });

  const roleTitle = useRoleTitle(roles);
  const isShown = !filterFirst && !!data && (!error || data.query === query);

  const pending = unsettled(changes, data?.version ?? 0);
  const users = arrangeUsers(data?.users ?? [], {
    sort: { column: 'name', direction: 'ascending' },
    roleTitle,
  }).map((user) => withChanges(user, pending));
  const groups = useMemo(
    () =>
      matrixGroups(data?.index ?? {}, data?.users ?? [], {
        groupSearch,
        onlyTheirs,
        group,
        manyGroups,
      }),
    [data, groupSearch, onlyTheirs, group, manyGroups],
  );
  const shownGroups = groups.slice(0, groupLimit);
  // Without what's being removed: the last Manager may be among them.
  const current = pending
    .filter(({ isMember }) => !isMember)
    .reduce(
      (known, { userId, groupId }) =>
        afterChange(
          known,
          { kind: 'memberships', userId, groups: { [groupId]: false } },
          data?.index ?? {},
        ),
      data?.viewer ?? viewer,
    );
  const userHref = (id: string) => usersGroupsHref(basePath, 'users', id);
  const groupHref = (id: string) => usersGroupsHref(basePath, 'groups', id);

  const groupCells = (user: UserSummary): GridCell[] =>
    membershipCells(user, shownGroups, {
      viewer: current,
      index: data?.index ?? {},
      leaving:
        user.id === current.id
          ? pending
              .filter((item) => item.userId === user.id && !item.isMember)
              .map(({ groupId }) => groupId)
          : [],
    }).map(({ isMember, reason, via }, x) => {
      const made = changes.find(
        ({ userId, groupId }) =>
          userId === user.id && groupId === shownGroups[x].id,
      );
      if (made?.status === 'saving') {
        return {
          isChecked: isMember,
          status: 'saving',
          note: t(messages.matrixSaving),
        };
      }
      const lock = via
        ? t(messages.matrixVia, { group: via.title })
        : reason && t(REASON_MESSAGES[reason]);
      // Where it can be changed, or seen why it can't.
      const about =
        via ??
        (reason && GROUP_REASONS.includes(reason) ? shownGroups[x] : undefined);
      const link = !lock
        ? undefined
        : about
          ? {
              href: groupHref(about.id),
              label: t(messages.userCreatedOpen, { name: about.title }),
            }
          : {
              href: userHref(user.id),
              label: t(messages.userCreatedOpen, { name: userTitle(user) }),
            };
      if (made?.status === 'failed') {
        return {
          isChecked: isMember,
          isLocked: !!lock,
          status: 'failed',
          note: [made.error, lock].filter(Boolean).join(' '),
          link,
        };
      }
      return {
        isChecked: isMember,
        isLocked: !!lock,
        isInherited: !!via,
        note: lock,
        link,
      };
    });

  const roleCells = (user: UserSummary): GridCell[] =>
    roles.map(({ id }) => {
      const held = user.roles.find(({ role }) => role === id);
      const source = !held
        ? undefined
        : !user.rolesResolved
          ? messages.matrixRoleUnresolved
          : held.direct
            ? messages.matrixRoleDirect
            : held.inheritedFrom.length
              ? messages.roleInheritedFrom
              : messages.roleSourceNotReported;
      return {
        isChecked: !!held,
        isLocked: true,
        isInherited: !!held && !(user.rolesResolved && held.direct),
        link: {
          href: userHref(user.id),
          label: t(messages.userCreatedOpen, { name: userTitle(user) }),
        },
        note: source
          ? t(source, {
              groups:
                held?.inheritedFrom.map(({ title }) => title).join(', ') ?? '',
            })
          : t(messages.matrixRolesReadOnly),
      };
    });

  const isRoles = mode === 'roles';
  const names = Object.fromEntries(
    users.map((user) => [user.id, userTitle(user)]),
  );
  const plan =
    toConfirm && data
      ? planUsers(toConfirm, users, current, data.index)
      : undefined;

  const clearSearch = () => set({ search: '' });
  const clearGroup = () => {
    set({ group: undefined });
    setClears(clears + 1);
  };
  const empty = isLoading ? (
    <Loading label={messages.usersLoading} />
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>
        {t(
          search && group
            ? messages.usersNoMatchesBoth
            : search
              ? messages.usersNoMatchesSearch
              : group
                ? messages.usersNoMatchesFilters
                : messages.usersNoMatches,
          { search, filters: group ? titleOf(group) : '' },
        )}
      </span>
      <span className="flex flex-wrap justify-center gap-2">
        {search && (
          <Button size="S" accent onPress={clearSearch}>
            {t(messages.usersClearSearch)}
          </Button>
        )}
        {group && (
          <Button size="S" onPress={clearGroup}>
            {t(messages.usersClearFilters)}
          </Button>
        )}
      </span>
    </div>
  );

  const allGroups =
    setup.index &&
    Object.values(setup.index)
      .filter((item) => !item.isSpecial)
      .sort((a, b) => a.title.localeCompare(b.title));
  const grid = {
    label: t(isRoles ? messages.matrixModeRoles : messages.sectionMemberships),
    rows: users.map((user) => ({
      id: user.id,
      title: userTitle(user),
      subtitle: user.fullname ? user.username : undefined,
      href: userHref(user.id),
    })),
    columns: isRoles
      ? roles.map(({ id }) => ({ id, title: roleTitle(id) }))
      : shownGroups.map((item) => ({
          id: item.id,
          title: item.title,
          actionsLabel: t(messages.usersActionsFor, { name: item.title }),
          actionsTitle: t(messages.matrixColumnListed, {
            group: item.title,
            number: users.length,
          }),
          actions: [
            ...(groupAccess(current, item, data?.index ?? {}).members
              ? [
                  { id: 'addToGroup', label: t(messages.matrixAddAll) },
                  { id: 'removeFromGroup', label: t(messages.matrixRemoveAll) },
                ]
              : []),
            {
              id: 'open',
              label: t(messages.matrixOpenGroup),
              href: groupHref(item.id),
            },
          ],
        })),
    cells: users.map(isRoles ? roleCells : groupCells),
    onToggle: change,
    empty,
  };
  const confirmedRoles = (
    (toConfirm && data?.index[toConfirm.groupId]?.roles) ||
    []
  )
    .filter((role) => role !== 'Member' && !isPseudoRole(role))
    .map(roleTitle)
    .join(', ');

  return (
    <div
      role="group"
      aria-label={t(messages.sectionMemberships)}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          label={t(messages.matrixSearchUsers)}
          placeholder={t(messages.matrixSearchUsersPlaceholder)}
          value={filters.search}
          onChange={(value) => set({ search: value })}
          className={isNarrow ? 'w-full' : 'w-full max-w-58'}
        />
        <Filters isNarrow={isNarrow} count={group ? 1 : 0}>
          {!isWide && (
            <GroupFilter
              // Clearing the filters also clears what was typed.
              key={clears}
              value={group}
              onChange={(id) => set({ group: id })}
              groups={allGroups}
            />
          )}
          {!isRoles && (
            <>
              <SearchField
                label={t(messages.matrixSearchGroups)}
                placeholder={t(messages.matrixSearchGroupsPlaceholder)}
                value={filters.groupSearch}
                onChange={(value) => set({ groupSearch: value })}
                className={isNarrow ? 'w-full' : 'w-full max-w-58'}
              />
              <Switch
                isSelected={onlyTheirs}
                onChange={(value) => set({ onlyTheirs: value })}
                className="min-h-12"
              >
                {t(messages.matrixOnlyTheirs)}
              </Switch>
            </>
          )}
        </Filters>
        <div className="ms-auto flex flex-col gap-1">
          <span id={modeId} className="text-xs font-medium text-quanta-pigeon">
            {t(messages.matrixMode)}
          </span>
          <ToggleButtonGroup
            aria-labelledby={modeId}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[mode]}
            onSelectionChange={([key]) =>
              set({ mode: key === 'roles' ? 'roles' : 'groups' })
            }
          >
            <ToggleButton id="groups">
              {t(messages.matrixModeGroups)}
            </ToggleButton>
            <ToggleButton id="roles">
              {t(messages.matrixModeRoles)}
            </ToggleButton>
          </ToggleButtonGroup>
        </div>
      </div>

      {isRoles && (
        <Notice title={t(messages.matrixRolesTitle)}>
          {t(messages.matrixRolesHelp)}
        </Notice>
      )}
      {failed.length > 0 && (
        <Notice
          variant="error"
          title={t(
            counted(failed.length, {
              one: messages.matrixFailedOne,
              other: messages.matrixFailed,
            }),
            { number: failed.length },
          )}
          onDismiss={dismissFailed}
          actions={
            <Button size="S" accent onPress={retryFailed}>
              {t(messages.usersRetry)}
            </Button>
          }
        >
          {t(messages.matrixFailedHelp)}
          <ul className="m-0 list-disc ps-5">
            {failed.map(({ userId, groupId, error: why }) => (
              <li key={`${userId}:${groupId}`}>{why}</li>
            ))}
          </ul>
        </Notice>
      )}
      {bulk.outcome && (
        <OutcomeNotice
          outcome={bulk.outcome}
          isRetrying={bulk.isRunning}
          onRetry={bulk.retry}
          onDismiss={bulk.dismiss}
        />
      )}
      <div className="flex items-start gap-4">
        {isWide && (
          <GroupSidebar
            value={group}
            onChange={(id) => set({ group: id })}
            groups={allGroups}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {filterFirst && (
            <SearchFirst
              title={t(messages.matrixFilterFirst)}
              settingsHref={settingsHref}
            >
              {t(messages.matrixFilterFirstHint)}
            </SearchFirst>
          )}
          {error && !filterFirst && (
            <LoadError
              message={messages.usersLoadError}
              error={error}
              onRetry={() => void reload()}
            />
          )}
          {!filterFirst && !data && !error && (
            <Loading label={messages.usersLoading} />
          )}
          {isShown && !isRoles && manyGroups && !groupSearch && (
            <p className="m-0 text-sm text-quanta-pigeon">
              {t(messages.matrixManyGroups)}
            </p>
          )}
          {isShown && !isRoles && !groups.length && users.length > 0 && (
            <p className="m-0 text-sm">{t(messages.matrixNoGroups)}</p>
          )}
          {isShown && (
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-quanta-pigeon">
              <p role="status" className="m-0 text-sm">
                {!isLoading &&
                  (isRoles
                    ? t(messages.matrixSizeRoles, {
                        users: users.length,
                        roles: roles.length,
                      })
                    : t(messages.matrixSize, {
                        users: users.length,
                        groups: shownGroups.length,
                      }))}
              </p>
              {!isRoles && !isNarrow && (
                <p className="m-0 text-xs">{t(messages.matrixKeys)}</p>
              )}
            </div>
          )}
          {isShown &&
            (isNarrow ? (
              <PermissionList {...grid} />
            ) : (
              <>
                <PermissionGrid
                  // The columns are others.
                  key={mode}
                  {...grid}
                  rowsLabel={t(messages.usersColumnName)}
                  onAction={(groupId, kind) => {
                    if (kind === 'addToGroup' || kind === 'removeFromGroup') {
                      setToConfirm({ kind, groupId });
                    }
                  }}
                  // The plan needs to know where everyone is.
                  isActionsDisabled={
                    !users.length || pending.length > 0 || bulk.isRunning
                  }
                  isReadOnly={isRoles}
                />
                <Legend mode={mode} />
              </>
            ))}
          {isShown && (
            <div className="flex flex-wrap items-center gap-3">
              {data.query === query && data.mayHaveMore && (
                <Button
                  size="S"
                  accent
                  isPending={isLoading}
                  onPress={() => setMore({ query, limit: limit + PAGE })}
                >
                  {t(messages.matrixMoreUsers)}
                </Button>
              )}
              {!isRoles && groups.length > shownGroups.length && (
                <Button
                  size="S"
                  accent
                  onPress={() => setGroupLimit(groupLimit + GROUPS_PAGE)}
                >
                  {t(messages.matrixMoreGroups, {
                    number: groups.length - shownGroups.length,
                  })}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Always there, so screen readers announce what changes in it. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <BulkDialog
        kind={toConfirm?.kind}
        plan={plan}
        names={names}
        target={toConfirm && titleOf(toConfirm.groupId)}
        isConfirmation
        isRunning={bulk.isRunning}
        onClose={() => setToConfirm(undefined)}
        onConfirm={() =>
          toConfirm &&
          plan &&
          void bulk.run(toConfirm, plan, names, titleOf(toConfirm.groupId))
        }
      >
        {confirmedRoles && (
          <p className="m-0 text-sm">
            {t(
              toConfirm?.kind === 'removeFromGroup'
                ? messages.matrixRemoveHelp
                : messages.matrixAddHelp,
              { roles: confirmedRoles },
            )}
          </p>
        )}
      </BulkDialog>
    </div>
  );
}
