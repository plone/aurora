import { Button, Link, Tag, TagGroup } from '@plone/quanta';
import { GroupIcon, LockIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { REASON_MESSAGES, messages } from '../../messages';
import { membershipsOf, viaChain, type GroupIndex } from '../../groupGraph';
import { wouldLockOut } from '../../permissions';
import type { Viewer } from '../../types';
import { LockedReason } from '../LockedReason/LockedReason';
import { StatusChip } from '../StatusChip/StatusChip';
import { GroupPicker } from './GroupPicker';

export interface GroupsFieldProps {
  /** Every group the user is in, also through another one. */
  groups: string[];
  /** The changes not saved yet: to add (`true`) or to remove (`false`). */
  edits: Record<string, boolean>;
  onChange: (groupId: string, isMember: boolean) => void;
  index: GroupIndex;
  viewer: Viewer;
  /** The user. Left out for a new one. */
  userId?: string;
  isDisabled?: boolean;
  /** A group's sheet, to link to the groups that can only be changed there. */
  groupHref?: (id: string) => string;
}

/**
 * A user's groups, each with a button to leave it. The ones reached through
 * another group are listed apart, with the way there: they can only be left
 * by leaving that one. Changes wait for the form's Save.
 */
export function GroupsField({
  groups,
  edits,
  onChange,
  index,
  viewer,
  userId = '',
  isDisabled,
  groupHref,
}: GroupsFieldProps) {
  const t = useTranslate();
  const memberships = membershipsOf(groups, index).sort((a, b) =>
    a.title.localeCompare(b.title),
  );
  const nested = memberships.filter((group) => group.nested);
  const direct = memberships.filter((group) => !group.nested);
  const added = Object.keys(edits)
    .filter((id) => edits[id])
    .map((id) => ({ id, title: index[id]?.title ?? id }));
  const removed = direct.filter(({ id }) => edits[id] === false);

  const lockOf = (id: string) =>
    wouldLockOut(
      viewer,
      { kind: 'memberships', userId, groups: { ...edits, [id]: false } },
      index,
    );
  const kept = direct
    .filter(({ id }) => edits[id] === undefined)
    .map((group) => ({ ...group, lock: lockOf(group.id) }));
  const locked = kept.flatMap(({ id, title, lock }) =>
    lock.blocked ? [{ id, title, reason: lock.reason }] : [],
  );
  const tags = [
    ...kept
      .filter(({ lock }) => !lock.blocked)
      .map(({ id, title }) => ({ id, title, isNew: false })),
    ...added.map((group) => ({ ...group, isNew: true })),
  ];

  return (
    <div className="flex flex-col gap-3">
      {userId && memberships.length + added.length === 0 && (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.userNoGroups)}
        </p>
      )}
      {locked.map(({ id, title, reason }) => (
        <div key={id} className="flex flex-wrap items-center gap-2">
          <StatusChip color="dashed" icon={LockIcon}>
            {title}
          </StatusChip>
          <LockedReason>{t(REASON_MESSAGES[reason])}</LockedReason>
        </div>
      ))}
      {tags.length > 0 && (
        <TagGroup
          aria-label={t(messages.userGroups)}
          items={tags}
          onRemove={
            isDisabled
              ? undefined
              : (keys) => keys.forEach((key) => onChange(String(key), false))
          }
        >
          {({ id, title, isNew }) => {
            // For a new user, all of them are.
            const text =
              isNew && userId
                ? t(messages.userGroupNew, { group: title })
                : title;
            return (
              <Tag
                id={id}
                color={isNew && userId ? 'blue' : 'gray'}
                textValue={text}
                className="max-sm:min-h-11"
              >
                {text}
              </Tag>
            );
          }}
        </TagGroup>
      )}
      {removed.length > 0 && (
        <ul
          aria-label={t(messages.userGroupToRemove)}
          className="m-0 flex list-none flex-col gap-1 p-0 text-sm"
        >
          {removed.map(({ id, title }) => (
            <li key={id} className="flex flex-wrap items-center gap-2">
              <span className="line-through">{title}</span>
              <span className="text-xs text-quanta-pigeon">
                {t(messages.userGroupToRemove)}
              </span>
              {!isDisabled && (
                <Button
                  size="S"
                  accent
                  aria-label={t(messages.userGroupUndoNamed, { group: title })}
                  onPress={() => onChange(id, true)}
                >
                  {t(messages.userGroupUndo)}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isDisabled && (
        <GroupPicker
          index={index}
          viewer={viewer}
          principal={{ id: userId, type: 'user' }}
          // Someone in a group through another one can also be added to it,
          // but Plone wouldn't tell the difference afterwards.
          exclude={[...added, ...memberships].map(({ id }) => id)}
          onPick={(id) => onChange(id, true)}
        />
      )}
      {nested.length > 0 && (
        <div className="flex flex-col gap-2 text-sm">
          <h4 className="m-0 text-xs font-medium text-quanta-pigeon">
            {t(messages.userNestedGroups)}
          </h4>
          <ul
            aria-label={t(messages.userNestedGroups)}
            className="m-0 flex list-none flex-col gap-1.5 p-0"
          >
            {nested.map(({ id, title }) => (
              <li key={id} className="flex flex-wrap items-center gap-2">
                <GroupIcon size="xs" aria-hidden />
                <span className="font-medium">
                  {groupHref ? (
                    <Link href={groupHref(id)}>{title}</Link>
                  ) : (
                    title
                  )}
                </span>
                <span className="text-xs text-quanta-pigeon">
                  {t(messages.roleVia, {
                    groups: viaChain(id, memberships)
                      // Without the group itself.
                      .slice(1)
                      .map((group) => group.title)
                      .join(' → '),
                  })}
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs text-quanta-pigeon">
            {t(messages.userNestedGroupsHelp)}
          </p>
        </div>
      )}
    </div>
  );
}
