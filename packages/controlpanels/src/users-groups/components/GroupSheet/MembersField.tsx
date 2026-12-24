import { useState } from 'react';
import { Button } from '@plone/quanta';
import { GroupIcon, UserIcon } from '@plone/icons';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import type { GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, messages } from '../../messages';
import { wouldLockOut } from '../../permissions';
import type { GroupDetails, PrincipalRef, Viewer } from '../../types';
import { Notice } from '../Notice/Notice';
import { PrincipalPicker } from './PrincipalPicker';

const keyOf = ({ type, id }: PrincipalRef) => `${type}:${id}`;

export interface MembersFieldProps {
  group: GroupDetails;
  /** What the screens call the group. */
  name: string;
  index: GroupIndex;
  viewer: Viewer;
  isReadOnly?: boolean;
  isLoading: boolean;
  onLoadMore: () => void;
  /** Reads the group again, after a change. */
  onChanged: () => Promise<void>;
}

/**
 * A group's direct members, users and groups. Each change is made at once:
 * with long lists, changes waiting for a Save would be easy to lose. A member
 * only comes or goes once Plone has confirmed it.
 */
export function MembersField({
  group,
  name,
  index,
  viewer,
  isReadOnly,
  isLoading,
  onLoadMore,
  onChanged,
}: MembersFieldProps) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUsersGroupsDriver();
  const { nestedGroups } = driver.capabilities;
  const [pending, setPending] = useState<string[]>([]);
  const [problem, setProblem] = useState<{ text: string; details: string }>();

  const change = async (principal: PrincipalRef, isMember: boolean) => {
    const key = keyOf(principal);
    setPending((current) => [...current, key]);
    setProblem(undefined);
    try {
      await driver.changeMembers(group.id, { [principal.id]: isMember });
      await onChanged();
      notify({
        title: t(
          isMember ? messages.groupMemberAdded : messages.groupMemberRemoved,
          { name: principal.title, group: name },
        ),
        variant: 'success',
      });
    } catch (error) {
      const failure = toFailure(error);
      const text = isMember
        ? messages.groupMemberAddError
        : messages.groupMemberRemoveError;
      setProblem({
        text: `${t(text, { name: principal.title })} ${t(failure.message)}`,
        details: failure.details,
      });
    } finally {
      setPending((current) => current.filter((item) => item !== key));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {!isReadOnly && (
        <>
          <p className="m-0 text-sm text-quanta-pigeon">
            {t(messages.groupMembersNow)}
          </p>
          <PrincipalPicker
            groupId={group.id}
            index={index}
            viewer={viewer}
            exclude={group.members}
            onPick={(principal) => void change(principal, true)}
          />
        </>
      )}
      {problem && (
        <Notice variant="error" details={[problem.details]}>
          {problem.text}
        </Notice>
      )}
      {group.members.length === 0 ? (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.groupNoMembers)}
        </p>
      ) : (
        <ul
          aria-label={t(messages.groupMembers)}
          className="m-0 flex list-none flex-col p-0 text-sm"
        >
          {group.members.map((member) => {
            const isGroup = member.type === 'group';
            const Icon = isGroup ? GroupIcon : UserIcon;
            const count = index[member.id]?.memberCount;
            const lockOut = wouldLockOut(
              viewer,
              {
                kind: 'members',
                groupId: group.id,
                principals: { [member.id]: false },
              },
              index,
            );
            const canRemove = !isReadOnly && (!isGroup || nestedGroups);
            return (
              <li
                key={keyOf(member)}
                className={`
                  flex min-h-11 items-center justify-between gap-3 border-0 border-b border-solid
                  border-quanta-smoke py-1
                `}
              >
                <span className="flex items-center gap-2">
                  <Icon size="sm" aria-hidden className="shrink-0" />
                  <span className="flex flex-col wrap-anywhere">
                    <span>{member.title}</span>
                    {member.title !== member.id && (
                      <span className="text-xs text-quanta-pigeon">
                        {member.id}
                      </span>
                    )}
                    {isGroup && (
                      <span className="text-xs text-quanta-pigeon">
                        {count === undefined
                          ? t(messages.groupMemberGroup)
                          : t(messages.groupMemberOfCount, { number: count })}
                      </span>
                    )}
                    {canRemove && lockOut.blocked && (
                      <span className="text-xs text-quanta-pigeon">
                        {t(REASON_MESSAGES[lockOut.reason])}
                      </span>
                    )}
                  </span>
                </span>
                {canRemove && (
                  <Button
                    aria-label={t(messages.groupMemberRemoveNamed, {
                      name: member.title,
                    })}
                    isDisabled={lockOut.blocked}
                    // One at a time: whether a removal locks the viewer out
                    // depends on the ones before it.
                    isPending={pending.length > 0}
                    onPress={() => void change(member, false)}
                  >
                    {t(messages.groupMemberRemove)}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {group.mayHaveMoreMembers && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-quanta-pigeon">
            {t(messages.groupMembersShown, {
              shown: group.members.length,
              number: group.memberCount,
            })}
          </span>
          <Button isPending={isLoading} onPress={onLoadMore}>
            {t(messages.groupMembersMore)}
          </Button>
        </div>
      )}
    </div>
  );
}
