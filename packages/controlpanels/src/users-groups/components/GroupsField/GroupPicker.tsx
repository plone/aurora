import { useMemo, useState } from 'react';
import { ComboBox, ComboBoxItem } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { REASON_MESSAGES, messages } from '../../messages';
import type { GroupIndex } from '../../groupGraph';
import { canAddToGroup } from '../../permissions';
import type { PrincipalRef, Viewer } from '../../types';

/** A site can have thousands of groups. */
const SHOWN = 50;

export interface GroupPickerProps {
  index: GroupIndex;
  viewer: Viewer;
  /** Who is added. A new user has no id yet. */
  principal: Pick<PrincipalRef, 'id' | 'type'>;
  /** Groups to leave out: the principal is in them already. */
  exclude: string[];
  onPick: (groupId: string) => void;
}

/**
 * Finds a group by title or id, to add someone to it. A group the viewer
 * can't add to is listed, with the reason.
 */
export function GroupPicker({
  index,
  viewer,
  principal,
  exclude,
  onPick,
}: GroupPickerProps) {
  const t = useTranslate();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(0);
  const found = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return Object.values(index)
      .filter(
        (group) =>
          !group.isSpecial &&
          !exclude.includes(group.id) &&
          [group.title, group.id].some((value) =>
            value.toLowerCase().includes(needle),
          ),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [index, exclude, text]);

  return (
    <ComboBox
      // A new field for the next group, with the focus. Emptying this one
      // would open its list again, over the groups just added.
      key={picked}
      autoFocus={picked > 0}
      menuTrigger="input"
      // Already filtered, by id too.
      defaultFilter={() => true}
      label={t(messages.userGroupAdd)}
      placeholder={t(messages.userGroupSearch)}
      description={
        found.length > SHOWN
          ? t(messages.userGroupsLimited, { number: SHOWN })
          : undefined
      }
      inputValue={text}
      onInputChange={setText}
      value={null}
      onChange={(key) => {
        if (key === null) return;
        onPick(String(key));
        setText('');
        setPicked((count) => count + 1);
      }}
      items={found.slice(0, SHOWN)}
      renderEmptyState={() => t(messages.groupsNoMatches)}
    >
      {(group) => {
        const check = canAddToGroup(viewer, group.id, principal, index);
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
