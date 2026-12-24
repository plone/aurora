import { useCallback, useState } from 'react';
import { ComboBox, ComboBoxItem, ComboBoxSection } from '@plone/quanta';
import { GroupIcon, UserIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import type { GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import { canAddToGroup } from '../../permissions';
import type { PrincipalRef, UserSummary, Viewer } from '../../types';

/** Of each kind: more than these, and it's better to type more. */
const SHOWN = 10;

interface Found {
  users: UserSummary[];
  search: string;
}

export interface PrincipalPickerProps {
  /** The group they are added to. */
  groupId: string;
  index: GroupIndex;
  viewer: Viewer;
  /** The members already there. */
  exclude: PrincipalRef[];
  onPick: (principal: PrincipalRef) => void;
}

/**
 * Finds a user, or a group with `nestedGroups`, to add to a group. A group
 * that would end up inside itself is listed, with the reason.
 */
export function PrincipalPicker({
  groupId,
  index,
  viewer,
  exclude,
  onPick,
}: PrincipalPickerProps) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  const { nestedGroups } = driver.capabilities;
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(0);
  const search = useDebouncedValue(text.trim());

  const load = useCallback(async (): Promise<Found> => {
    if (!search) return { users: [], search };
    const { items } = await driver.searchUsers({
      search,
      // The members among them are left out.
      limit: SHOWN * 2,
    });
    return { users: items, search };
  }, [driver, search]);
  const { data, error } = useDriverData(load);

  const isMember = (type: PrincipalRef['type'], id: string) =>
    exclude.some((member) => member.type === type && member.id === id);
  const needle = search.toLowerCase();
  const isCurrent = data?.search === search && search === text.trim();
  const found: Array<PrincipalRef & { key: string }> =
    !search || !isCurrent
      ? []
      : [
          ...(nestedGroups ? Object.values(index) : [])
            .filter(
              ({ id, title, isSpecial }) =>
                !isSpecial &&
                !isMember('group', id) &&
                [id, title].some((value) =>
                  value.toLowerCase().includes(needle),
                ),
            )
            .sort((a, b) => a.title.localeCompare(b.title))
            .slice(0, SHOWN)
            .map(({ id, title }) => ({
              key: `group:${id}`,
              id,
              title,
              type: 'group' as const,
            })),
          ...data.users
            .filter(({ id }) => !isMember('user', id))
            .slice(0, SHOWN)
            .map(({ id, fullname, username }) => ({
              key: `user:${id}`,
              id,
              title: fullname || username,
              type: 'user' as const,
            })),
        ];

  const sections = (
    [
      { type: 'group', title: messages.groupPickGroups },
      { type: 'user', title: messages.groupPickUsers },
    ] as const
  ).filter(({ type }) => found.some((item) => item.type === type));

  const status = error
    ? messages.groupMemberSearchError
    : isCurrent && search
      ? messages.groupMemberNoMatches
      : messages.groupMemberSearching;

  return (
    <ComboBox
      // A new field for the next one, with the focus.
      key={picked}
      autoFocus={picked > 0}
      menuTrigger="input"
      // Already searched, by id and email too.
      defaultFilter={() => true}
      label={t(messages.groupMemberAdd)}
      placeholder={t(
        nestedGroups
          ? messages.groupMemberSearch
          : messages.groupMemberSearchUsers,
      )}
      // The list opens at once, and says so while it searches.
      renderEmptyState={() => t(status)}
      inputValue={text}
      onInputChange={setText}
      value={null}
      onChange={(key) => {
        const principal = found.find((item) => item.key === key);
        if (!principal) return;
        const { id, title, type } = principal;
        onPick({ id, title, type });
        setText('');
        setPicked((count) => count + 1);
      }}
    >
      {sections.map(({ type, title }) => (
        <ComboBoxSection<(typeof found)[number]>
          key={type}
          id={type}
          title={t(title)}
          items={found.filter((item) => item.type === type)}
        >
          {(item) => {
            const check = canAddToGroup(viewer, groupId, item, index);
            const Icon = item.type === 'group' ? GroupIcon : UserIcon;
            return (
              <ComboBoxItem
                id={item.key}
                textValue={item.title}
                isDisabled={!check.allowed}
              >
                <span className="flex items-center gap-2 whitespace-normal">
                  <Icon size="sm" aria-hidden />
                  <span className="flex flex-col">
                    <span>{item.title}</span>
                    {item.title !== item.id && (
                      <span className="text-xs">{item.id}</span>
                    )}
                    {!check.allowed && (
                      <span className="text-xs text-quanta-iron">
                        {t(REASON_MESSAGES[check.reason])}
                      </span>
                    )}
                  </span>
                </span>
              </ComboBoxItem>
            );
          }}
        </ComboBoxSection>
      ))}
    </ComboBox>
  );
}
