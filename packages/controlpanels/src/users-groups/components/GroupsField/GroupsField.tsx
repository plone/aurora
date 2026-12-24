import { Button } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { REASON_MESSAGES, messages } from '../../messages';
import { membershipsOf, viaChain, type GroupIndex } from '../../groupGraph';
import { wouldLockOut } from '../../permissions';
import type { Viewer } from '../../types';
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
}

/**
 * A user's groups. The ones reached through another group say which, and can
 * only be left by leaving that one. Changes wait for the form's Save.
 */
export function GroupsField({
  groups,
  edits,
  onChange,
  index,
  viewer,
  userId = '',
  isDisabled,
}: GroupsFieldProps) {
  const t = useTranslate();
  const memberships = membershipsOf(groups, index).sort(
    (a, b) =>
      Number(a.nested) - Number(b.nested) || a.title.localeCompare(b.title),
  );
  const added = Object.keys(edits)
    .filter((id) => edits[id])
    .map((id) => ({ id, title: index[id]?.title ?? id, nested: false }));

  return (
    <div className="flex flex-col gap-3">
      {memberships.length + added.length === 0 ? (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.userNoGroups)}
        </p>
      ) : (
        <ul
          aria-label={t(messages.userGroups)}
          className="m-0 flex list-none flex-col p-0 text-sm"
        >
          {[...added, ...memberships].map((group) => {
            const change = group.nested ? undefined : edits[group.id];
            const lockOut = wouldLockOut(
              viewer,
              {
                kind: 'memberships',
                userId,
                groups: { ...edits, [group.id]: false },
              },
              index,
            );
            const isBlocked =
              !group.nested && change === undefined && lockOut.blocked;
            const note = group.nested
              ? t(messages.userThroughGroups, {
                  groups: viaChain(group.id, memberships)
                    .slice(1)
                    .reverse()
                    .map(({ title }) => title)
                    .join(' → '),
                })
              : change === true
                ? t(messages.userGroupToAdd)
                : change === false
                  ? t(messages.userGroupToRemove)
                  : isBlocked
                    ? t(REASON_MESSAGES[lockOut.reason])
                    : undefined;
            return (
              <li
                key={group.id}
                className={`
                  flex min-h-11 items-center justify-between gap-3 border-0 border-b border-solid
                  border-quanta-smoke py-1
                `}
              >
                <span className="flex flex-col wrap-anywhere">
                  <span className={change === false ? 'line-through' : ''}>
                    {group.title}
                  </span>
                  {note && (
                    <span className="text-xs text-quanta-pigeon">{note}</span>
                  )}
                </span>
                {!group.nested && !isDisabled && (
                  <Button
                    isDisabled={isBlocked}
                    aria-label={t(
                      change === undefined
                        ? messages.userGroupRemoveNamed
                        : messages.userGroupUndoNamed,
                      { group: group.title },
                    )}
                    // Undoing goes back to what's saved.
                    onPress={() => onChange(group.id, change === false)}
                  >
                    {t(
                      change === undefined
                        ? messages.userGroupRemove
                        : messages.userGroupUndo,
                    )}
                  </Button>
                )}
              </li>
            );
          })}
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
    </div>
  );
}
