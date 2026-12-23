import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  SearchField,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { planUsers, type UsersBulkAction } from '../../bulk';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import { buildGroupIndex, type GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import { usersGroupsHref } from '../../paths';
import { viewerFrom } from '../../permissions';
import type {
  RoleInfo,
  UserSummary,
  UsersGroupsSettings,
  Viewer,
} from '../../types';
import { useRoleTitle } from '../../useRoleTitle';
import { BulkDialog } from '../BulkActions/BulkDialog';
import { OutcomeNotice } from '../BulkActions/OutcomeNotice';
import { useBulkOutcome } from '../BulkActions/useBulkOutcome';
import { Notice } from '../Notice/Notice';
import { arrangeUsers, userTitle } from '../UsersList/usersTable';
import { GroupFilter } from './GroupFilter';
import { PermissionGrid, type GridCell } from './PermissionGrid';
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

const PAGE = 25;
/** More columns than these are hard to find one's way in, and slow. */
const GROUPS_PAGE = 25;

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

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const t = useTranslate();
  const { message, details } = toFailure(error);
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice variant="error" details={[details]}>
        {t(messages.usersLoadError)} {t(message)}
      </Notice>
      <Button onPress={onRetry}>{t(messages.usersRetry)}</Button>
    </div>
  );
}

export interface MembershipMatrixProps {
  viewer: Viewer;
  /** Where the control panel lives. */
  basePath: string;
}

/**
 * The Memberships tab: which users are in which groups, changed cell by cell,
 * and which roles they have. With "many users" or "many groups", nothing is
 * listed (or asked of the backend) before a search. The filters are in the
 * URL.
 */
export function MembershipMatrix(props: MembershipMatrixProps) {
  const t = useTranslate();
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

  if (error) return <LoadError error={error} onRetry={() => void reload()} />;
  if (!data) {
    return (
      <p role="status" className="text-sm">
        {t(messages.usersLoading)}
      </p>
    );
  }
  // Only from here on in the browser: the filters come from the URL.
  return <Matrix setup={data} {...props} />;
}

function Matrix({
  setup,
  viewer,
  basePath,
}: MembershipMatrixProps & { setup: Setup }) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const { settings, roles } = setup;
  const { manyUsers, manyGroups } = settings;

  const [filters, setFilters] = useState(() =>
    readFilters(window.location.search),
  );
  const { group, onlyTheirs, mode } = filters;
  const set = (change: Partial<MatrixFilters>) =>
    setFilters((current) => ({ ...current, ...change }));
  const search = useDebouncedValue(filters.search.trim());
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
  const [clears, setClears] = useState(0);
  const [groupLimit, setGroupLimit] = useState(GROUPS_PAGE);

  // The graph is read once: who is in a group doesn't change its roles.
  const index = useRef(setup.index);
  const reloadLater = useRef<() => void>(() => {});
  const [announcement, setAnnouncement] = useState('');

  const titleOf = (id: string) => index.current?.[id]?.title ?? id;
  const { changes, change, version } = useMembershipChanges({
    onSettled: ({ userId, groupId, isMember, failure }: ChangeSettled) => {
      const user = data?.users.find(({ id }) => id === userId);
      const names = {
        name: user ? userTitle(user) : userId,
        group: titleOf(groupId),
      };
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
      const description = t(failure.message);
      notify({ title, description, variant: 'error' });
      return `${title} ${description}`;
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
      // Plone's own `admin` is outside the site: not found, and in no group.
      driver.getUser(viewer.id).then(viewerFrom, () => viewer),
    ]);
    index.current = graph;
    return {
      ...page,
      users: found.items,
      mayHaveMore: found.mayHaveMore,
      index: graph,
      viewer: current,
    };
  }, [driver, filterFirst, search, group, limit, query, viewer, version]);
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
  const current = data?.viewer ?? viewer;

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
      if (made?.status === 'failed') {
        return {
          isChecked: isMember,
          isLocked: !!lock,
          status: 'failed',
          note: [made.error, lock].filter(Boolean).join(' '),
        };
      }
      return { isChecked: isMember, isLocked: !!lock, note: lock };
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

  const empty = isLoading ? (
    <p className="p-4 text-sm">{t(messages.usersLoading)}</p>
  ) : (
    <div className="flex flex-col items-center gap-3 p-4 text-sm">
      <span>{t(messages.usersNoMatches)}</span>
      {(search || group) && (
        <Button
          onPress={() => {
            set({ search: '', group: undefined });
            setClears(clears + 1);
          }}
        >
          {t(messages.usersClear)}
        </Button>
      )}
    </div>
  );

  return (
    <div
      role="group"
      aria-label={t(messages.sectionMemberships)}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          label={t(messages.matrixSearchUsers)}
          value={filters.search}
          onChange={(value) => set({ search: value })}
          className="w-full max-w-60"
        />
        <GroupFilter
          // Clearing the filters also clears what was typed.
          key={clears}
          value={group}
          onChange={(id) => set({ group: id })}
          groups={
            setup.index &&
            Object.values(setup.index)
              .filter((item) => !item.isSpecial)
              .sort((a, b) => a.title.localeCompare(b.title))
          }
        />
        <ToggleButtonGroup
          aria-label={t(messages.matrixMode)}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[mode]}
          onSelectionChange={([key]) =>
            set({ mode: key === 'roles' ? 'roles' : 'groups' })
          }
          className="ms-auto"
        >
          <ToggleButton id="groups">
            {t(messages.matrixModeGroups)}
          </ToggleButton>
          <ToggleButton id="roles">{t(messages.matrixModeRoles)}</ToggleButton>
        </ToggleButtonGroup>
      </div>
      {!isRoles && !filterFirst && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <SearchField
            label={t(messages.matrixSearchGroups)}
            value={filters.groupSearch}
            onChange={(value) => set({ groupSearch: value })}
            className="w-full max-w-60"
          />
          <Switch
            isSelected={onlyTheirs}
            onChange={(value) => set({ onlyTheirs: value })}
            className="min-h-11"
          >
            {t(messages.matrixOnlyTheirs)}
          </Switch>
        </div>
      )}

      {filterFirst && (
        <div className="flex flex-col items-center gap-1 px-4 py-10 text-center text-sm">
          <p className="m-0 text-base font-semibold">
            {t(messages.matrixFilterFirst)}
          </p>
          <p className="m-0 text-quanta-pigeon">
            {t(messages.matrixFilterFirstHint)}
          </p>
        </div>
      )}
      {error && !filterFirst && (
        <LoadError error={error} onRetry={() => void reload()} />
      )}
      {bulk.outcome && (
        <OutcomeNotice
          outcome={bulk.outcome}
          isRetrying={bulk.isRunning}
          onRetry={bulk.retry}
          onDismiss={bulk.dismiss}
        />
      )}
      {!filterFirst && !data && !error && (
        <p role="status" className="m-0 text-sm">
          {t(messages.usersLoading)}
        </p>
      )}
      {isShown && isRoles && (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.matrixRolesReadOnly)}
        </p>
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
        <PermissionGrid
          // The columns are others.
          key={mode}
          label={t(
            isRoles ? messages.matrixModeRoles : messages.sectionMemberships,
          )}
          rowsLabel={t(messages.usersColumnName)}
          rows={users.map((user) => ({
            id: user.id,
            title: userTitle(user),
            subtitle: user.fullname ? user.username : undefined,
            href: usersGroupsHref(basePath, 'users', user.id),
          }))}
          columns={
            isRoles
              ? roles.map(({ id }) => ({ id, title: roleTitle(id) }))
              : shownGroups.map(({ id, title }) => ({
                  id,
                  title,
                  actionsLabel: t(messages.usersActionsFor, { name: title }),
                  actions: [
                    { id: 'addToGroup', label: t(messages.matrixAddAll) },
                    {
                      id: 'removeFromGroup',
                      label: t(messages.matrixRemoveAll),
                    },
                  ],
                }))
          }
          cells={users.map(isRoles ? roleCells : groupCells)}
          onToggle={change}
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
          empty={empty}
        />
      )}

      {/* Always there, so screen readers announce what changes in them. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p role="status" className="m-0 text-quanta-pigeon">
          {isShown && !isLoading && (
            <>{t(messages.usersShown, { number: users.length })}</>
          )}
        </p>
        {isShown && data.query === query && data.mayHaveMore && (
          <Button
            isPending={isLoading}
            onPress={() => setMore({ query, limit: limit + PAGE })}
          >
            {t(messages.usersLoadMore)}
          </Button>
        )}
        {isShown && !isRoles && groups.length > shownGroups.length && (
          <>
            <span className="text-quanta-pigeon">
              {t(messages.matrixGroupsShown, {
                shown: shownGroups.length,
                number: groups.length,
              })}
            </span>
            <Button onPress={() => setGroupLimit(groupLimit + GROUPS_PAGE)}>
              {t(messages.matrixMoreGroups)}
            </Button>
          </>
        )}
      </div>

      <BulkDialog
        kind={toConfirm?.kind}
        plan={plan}
        names={names}
        isRunning={bulk.isRunning}
        onClose={() => setToConfirm(undefined)}
        onConfirm={() =>
          toConfirm && plan && void bulk.run(toConfirm, plan, names)
        }
      >
        <p className="m-0 font-medium">
          {toConfirm && titleOf(toConfirm.groupId)}
        </p>
      </BulkDialog>
    </div>
  );
}
