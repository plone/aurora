import { useCallback, useId, useState } from 'react';
import { ListBox, ListBoxItem } from 'react-aria-components';
import { SearchField } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { messages } from '../../messages';

/** The list's key for "All users": never a group id. */
const ALL = '@all';
const FOUND = 20;

interface GroupItem {
  id: string;
  title: string;
  memberCount?: number;
}

/** Chooses the group whose users are listed, next to the matrix. */
export function GroupSidebar({
  value,
  onChange,
  groups,
}: {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  /** Every group. Left out with many groups: they are searched instead. */
  groups?: GroupItem[];
}) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const titleId = useId();
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim());
  const isSearched = !groups;
  const load = useCallback(
    async (): Promise<GroupItem[]> =>
      isSearched && search
        ? (await driver.searchGroups({ search, limit: FOUND })).items
            .filter((group) => !group.isSpecial)
            .map(({ id, title, memberCount }) => ({
              id,
              title: title || id,
              memberCount,
            }))
        : [],
    [driver, isSearched, search],
  );
  const { data = [], error } = useDriverData(load);

  const needle = text.trim().toLowerCase();
  const found = groups
    ? groups.filter(({ id, title }) =>
        [id, title].some((name) => name.toLowerCase().includes(needle)),
      )
    : data;
  // The chosen one stays, whatever is searched.
  const chosen =
    value && !found.some(({ id }) => id === value)
      ? [groups?.find(({ id }) => id === value) ?? { id: value, title: value }]
      : [];
  const items: GroupItem[] = [
    { id: ALL, title: t(messages.matrixAllUsers) },
    ...chosen,
    ...found,
  ];

  return (
    <section
      aria-labelledby={titleId}
      className="flex w-50 shrink-0 flex-col gap-2 text-sm"
    >
      <h2 id={titleId} className="m-0 text-sm font-semibold">
        {t(messages.matrixFilterByGroup)}
      </h2>
      <SearchField
        aria-label={t(messages.userGroupSearch)}
        placeholder={t(
          isSearched ? messages.groupsSearchById : messages.userGroupSearch,
        )}
        value={text}
        onChange={setText}
      />
      <ListBox
        aria-labelledby={titleId}
        items={items}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[value ?? ALL]}
        onSelectionChange={(keys) => {
          const [key] = keys === 'all' ? [] : keys;
          onChange(key === ALL || key === undefined ? undefined : String(key));
        }}
        className="flex max-h-[70vh] flex-col overflow-auto outline-0"
      >
        {({ id, title, memberCount }) => (
          <ListBoxItem
            id={id}
            textValue={title}
            className={`
              flex cursor-default items-center justify-between gap-3 rounded-md px-3 py-2
              -outline-offset-2 outline-quanta-cobalt
              hover:bg-quanta-snow
              focus-visible:outline-2
              selected:bg-quanta-arctic selected:font-medium selected:text-quanta-royal
              forced-colors:selected:bg-[Highlight] forced-colors:selected:text-[HighlightText]
            `}
          >
            <span className="min-w-0 wrap-anywhere">{title}</span>
            {memberCount !== undefined && (
              <span className="shrink-0 text-xs tabular-nums opacity-70">
                {memberCount}
              </span>
            )}
          </ListBoxItem>
        )}
      </ListBox>
      {isSearched && !search && (
        <p className="m-0 text-xs text-quanta-pigeon">
          {t(messages.matrixTypeToFind)}
        </p>
      )}
      {(error || (needle && !found.length && text.trim() === search)) && (
        <p role="status" className="m-0 text-xs text-quanta-pigeon">
          {t(error ? messages.groupsLoadError : messages.groupsNoMatches)}
        </p>
      )}
    </section>
  );
}
