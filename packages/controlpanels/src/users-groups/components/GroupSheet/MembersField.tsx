import { useState } from 'react';
import { Button, SearchField } from '@plone/quanta';
import { GroupIcon, UserIcon } from '@plone/icons';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { toFailure } from '../../failure';
import type { GroupIndex } from '../../groupGraph';
import { REASON_MESSAGES, counted, messages } from '../../messages';
import { wouldLockOut } from '../../permissions';
import type { GroupDetails, PrincipalRef, Viewer } from '../../types';
import { LockedReason } from '../LockedReason/LockedReason';
import { Notice } from '../Notice/Notice';
import { StatusChip } from '../StatusChip/StatusChip';
import { PrincipalPicker } from './PrincipalPicker';

/** More than fit at a glance. */
const FILTER_FROM = 8;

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
  // Since the sheet was opened.
  const [added, setAdded] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [problem, setProblem] = useState<{ text: string; details: string }>();

  const change = async (principal: PrincipalRef, isMember: boolean) => {
    const key = keyOf(principal);
    setPending((current) => [...current, key]);
    setProblem(undefined);
    try {
      await driver.changeMembers(group.id, { [principal.id]: isMember });
      setAdded((current) =>
        isMember ? [...current, key] : current.filter((item) => item !== key),
      );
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

  const needle = filter.trim().toLowerCase();
  const members = [...group.members]
    // Groups first: each stands for many.
    .sort((a, b) => Number(b.type === 'group') - Number(a.type === 'group'))
    .filter(({ id, title }) =>
      [id, title].some((text) => text.toLowerCase().includes(needle)),
    );

  return (
    <div className="flex flex-col gap-3">
      {!isReadOnly && (
        <>
          <Notice>{t(messages.groupMembersNow)}</Notice>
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
      {(group.members.length > FILTER_FROM || needle) && (
        <SearchField
          label={t(messages.groupMembersFilter)}
          description={
            group.mayHaveMoreMembers
              ? t(messages.groupMembersFilterLoaded)
              : undefined
          }
          value={filter}
          onChange={setFilter}
        />
      )}
      {members.length === 0 ? (
        <p role="status" className="m-0 text-sm text-quanta-pigeon">
          {needle
            ? t(messages.groupMembersFilterNone, { search: filter.trim() })
            : t(messages.groupNoMembers)}
        </p>
      ) : (
        <ul
          aria-label={t(messages.groupMembers)}
          className="m-0 flex list-none flex-col p-0 text-sm"
        >
          {members.map((member) => {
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
            const isRemoving = pending.includes(keyOf(member));
            const canRemove = !isReadOnly && (!isGroup || nestedGroups);
            return (
              <li
                key={keyOf(member)}
                aria-busy={isRemoving}
                className={`
                  flex min-h-11 items-center justify-between gap-3 border-0 border-b border-solid
                  border-quanta-smoke py-1
                `}
              >
                <span className="flex items-center gap-2">
                  <Icon size="sm" aria-hidden className="shrink-0" />
                  <span className="flex flex-col wrap-anywhere">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{member.title}</span>
                      {isGroup && (
                        <StatusChip>
                          {count === undefined
                            ? t(messages.groupMemberGroup)
                            : t(
                                counted(count, {
                                  one: messages.groupMemberOfCountOne,
                                  other: messages.groupMemberOfCount,
                                }),
                                { number: count },
                              )}
                        </StatusChip>
                      )}
                      {isRemoving ? (
                        <StatusChip color="yellow">
                          {t(messages.groupMemberRemoving)}
                        </StatusChip>
                      ) : (
                        added.includes(keyOf(member)) && (
                          <StatusChip color="green">
                            {t(messages.groupMemberJustAdded)}
                          </StatusChip>
                        )
                      )}
                    </span>
                    {member.title !== member.id && (
                      <span className="font-mono text-xs opacity-70">
                        {member.id}
                      </span>
                    )}
                    {canRemove && lockOut.blocked && (
                      <LockedReason>
                        {t(REASON_MESSAGES[lockOut.reason])}
                      </LockedReason>
                    )}
                  </span>
                </span>
                {canRemove && (
                  <Button
                    size="S"
                    className="max-sm:min-h-11"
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
          <Button accent isPending={isLoading} onPress={onLoadMore}>
            {t(messages.groupMembersMore)}
          </Button>
        </div>
      )}
    </div>
  );
}
