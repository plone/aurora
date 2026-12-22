import { Checkbox } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { REASON_MESSAGES, messages } from '../../messages';
import type { RoleOption } from '../../userForm';

export interface RolesFieldProps {
  options: RoleOption[];
  /** A role's title in the current language. */
  roleTitle: (id: string) => string;
  onChange: (role: string, isSelected: boolean) => void;
  isDisabled?: boolean;
}

/**
 * One checkbox per role. The ones that can't be changed say why: a role from
 * a group names the group, and a note below explains the rest once.
 */
export function RolesField({
  options,
  roleTitle,
  onChange,
  isDisabled,
}: RolesFieldProps) {
  const t = useTranslate();
  return (
    <div
      role="group"
      aria-label={t(messages.userRoles)}
      className="flex flex-col gap-2"
    >
      {options.map((option) => {
        const why = option.inheritedFrom.length
          ? t(messages.roleInheritedFrom, {
              groups: option.inheritedFrom.map(({ title }) => title).join(', '),
            })
          : option.reason && t(REASON_MESSAGES[option.reason]);
        return (
          <Checkbox
            key={option.id}
            isSelected={option.isSelected}
            isDisabled={isDisabled || option.isDisabled}
            onChange={(isSelected) => onChange(option.id, isSelected)}
            description={
              // Readable, although the checkbox is disabled.
              why && <span className="text-quanta-pigeon">{why}</span>
            }
          >
            {roleTitle(option.id)}
          </Checkbox>
        );
      })}
      {options.some((option) => option.reason === 'uncertainRole') && (
        <p className="m-0 text-sm text-quanta-pigeon">
          {t(messages.reasonUncertainRole)}
        </p>
      )}
    </div>
  );
}
