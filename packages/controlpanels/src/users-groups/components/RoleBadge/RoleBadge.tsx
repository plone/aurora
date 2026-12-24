import { Button, TooltipTrigger } from 'react-aria-components';
import { Tooltip } from '@plone/quanta';
import { GroupIcon } from '@plone/icons';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { messages } from '../../messages';
import type { RoleAssignment } from '../../types';

const BASE = `
  m-0 box-border inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 font-sans
  text-xs font-medium whitespace-nowrap
`;
const DIRECT =
  'border-solid border-quanta-sky bg-quanta-arctic text-quanta-royal';
const INHERITED =
  'border-dashed border-quanta-dolphin bg-transparent text-quanta-iron';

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
 * One of a user's roles: a solid badge when it's assigned to the user, a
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
        className={`
          ${BASE}
          ${DIRECT}
        `}
      >
        {title}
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
          ${BASE}
          ${INHERITED}
          whitespace-normal
        `}
      >
        <GroupIcon size="xs" aria-hidden />
        <span>
          {title} <span className="font-normal">({source})</span>
        </span>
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
          ${BASE}
          ${INHERITED}
          cursor-default outline-offset-2 outline-quanta-cobalt
          focus-visible:outline-2
        `}
      >
        <GroupIcon size="xs" aria-hidden />
        {title}
      </Button>
      <Tooltip>{source}</Tooltip>
    </TooltipTrigger>
  );
}
