import { useId } from 'react';
import { Checkbox } from '@plone/quanta';
import { InheritedIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { REASON_MESSAGES, messages } from '../../messages';
import type { AccessReason } from '../../permissions';
import type { RoleOption } from '../../userForm';
import { GroupLinks } from '../GroupLinks/GroupLinks';
import { LockedReason } from '../LockedReason/LockedReason';
import { StatusChip } from '../StatusChip/StatusChip';

export interface RolesFieldProps {
  options: RoleOption[];
  /** A role's title in the current language. */
  roleTitle: (id: string) => string;
  onChange: (role: string, isSelected: boolean) => void;
  isDisabled?: boolean;
  /** A group's sheet, to link to the groups that give a role. */
  groupHref?: (id: string) => string;
}

const isInherited = (option: RoleOption) =>
  option.inheritedFrom.length > 0 ||
  option.reason === 'uncertainRole' ||
  option.reason === 'sourceNotReported';

/**
 * One checkbox per role. The ones that can't be changed say why, below: a
 * role from a group names the group, and the other reasons are given once for
 * all the roles they apply to.
 */
export function RolesField({
  options,
  roleTitle,
  onChange,
  isDisabled,
  groupHref,
}: RolesFieldProps) {
  const t = useTranslate();
  const id = useId();
  const reasonId = (reason: AccessReason) => `${id}-${reason}`;
  const reasons = new Map<AccessReason, string[]>();
  for (const option of options) {
    if (!option.reason || isInherited(option)) continue;
    reasons.set(option.reason, [
      ...(reasons.get(option.reason) ?? []),
      roleTitle(option.id),
    ]);
  }

  const checkbox = (option: RoleOption, describedBy?: string) => (
    <Checkbox
      isSelected={option.isSelected}
      isDisabled={isDisabled || option.isDisabled}
      onChange={(isSelected) => onChange(option.id, isSelected)}
      aria-describedby={describedBy}
      // Disabled, Quanta's text is too light to read.
      className={isDisabled || option.isDisabled ? 'text-quanta-iron' : ''}
    >
      {roleTitle(option.id)}
    </Checkbox>
  );

  return (
    <div
      role="group"
      aria-label={t(messages.userRoles)}
      className="flex flex-col gap-3"
    >
      <div
        className={`
          grid grid-cols-1 gap-x-4 gap-y-2
          sm:grid-cols-3
        `}
      >
        {options
          .filter((option) => !isInherited(option))
          .map((option) => (
            <div key={option.id}>
              {checkbox(option, option.reason && reasonId(option.reason))}
            </div>
          ))}
      </div>
      {options.filter(isInherited).map((option, position) => {
        const describedBy = `${id}-inherited-${position}`;
        const { inheritedFrom } = option;
        return (
          <div key={option.id} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              {checkbox(option, describedBy)}
              <StatusChip color="dashed" icon={InheritedIcon}>
                {inheritedFrom.length
                  ? t(messages.roleVia, {
                      groups: inheritedFrom
                        .map(({ title }) => title)
                        .join(', '),
                    })
                  : t(messages.roleNoSource)}
              </StatusChip>
            </div>
            <div className="ms-7.5">
              <LockedReason id={describedBy}>
                {inheritedFrom.length ? (
                  <GroupLinks
                    message={messages.reasonInheritedRole}
                    groups={inheritedFrom}
                    hrefOf={groupHref}
                  />
                ) : (
                  option.reason && t(REASON_MESSAGES[option.reason])
                )}
              </LockedReason>
            </div>
          </div>
        );
      })}
      {[...reasons].map(([reason, titles]) => (
        <LockedReason key={reason} id={reasonId(reason)}>
          <strong className="font-medium">{titles.join(', ')}:</strong>{' '}
          {t(REASON_MESSAGES[reason])}
        </LockedReason>
      ))}
    </div>
  );
}
