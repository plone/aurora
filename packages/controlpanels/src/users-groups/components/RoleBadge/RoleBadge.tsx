import { Button, TooltipTrigger } from 'react-aria-components';
import { Tooltip } from '@plone/quanta';
import { InheritedIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import type { RoleAssignment } from '../../types';
import { ChipContent, chipStyles } from '../StatusChip/StatusChip';

export interface RoleBadgeProps {
  assignment: RoleAssignment;
  /** The role's title in the current language. */
  title: string;
  /**
   * Writes the source of an inherited role next to its title, instead of in a
   * tooltip: where there's room, and on touch screens, which have no tooltips.
   */
  showSource?: boolean;
}

/**
 * One of a user's roles: a solid badge with a dot when it's assigned to the user, a
 * dashed one with an icon when a group gives it. Without the groups' roles
 * (`rolesResolved: false`) nothing tells the two apart, and the badge is
 * plain.
 */
export function RoleBadge({ assignment, title, showSource }: RoleBadgeProps) {
  const t = useTranslate();
  const { direct, inheritedFrom, sourceNotReported } = assignment;
  if (direct || (inheritedFrom.length === 0 && !sourceNotReported)) {
    return (
      <span
        data-role-source={direct ? 'direct' : 'unknown'}
        className={chipStyles('blue')}
      >
        <ChipContent>{title}</ChipContent>
      </span>
    );
  }
  const source = sourceNotReported
    ? t(messages.roleSourceNotReported)
    : t(messages.roleInheritedFrom, {
        groups: inheritedFrom.map((group) => group.title).join(', '),
      });
  if (showSource) {
    return (
      <span
        data-role-source="inherited"
        className={`
          ${chipStyles('dashed')}
          whitespace-normal
        `}
      >
        <ChipContent icon={InheritedIcon}>
          <span>
            {title} <span className="font-normal">({source})</span>
          </span>
        </ChipContent>
      </span>
    );
  }
  return (
    <TooltipTrigger delay={300}>
      {/* A button, so the keyboard reaches the tooltip. Its name has the
          source too: the tooltip is never the only place that says it. */}
      <Button
        data-role-source="inherited"
        aria-label={`${title}. ${source}`}
        className={`
          ${chipStyles('dashed')}
          cursor-default outline-offset-2 outline-quanta-cobalt
          focus-visible:outline-2
        `}
      >
        <ChipContent icon={InheritedIcon}>{title}</ChipContent>
      </Button>
      <Tooltip>{source}</Tooltip>
    </TooltipTrigger>
  );
}
