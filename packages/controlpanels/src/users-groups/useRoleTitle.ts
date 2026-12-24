import { useMemo } from 'react';
import { useTranslate } from '../provider/ControlPanelsProvider';
import { roleMessage } from './messages';
import type { RoleInfo } from './types';

/** A role's title in the current language, or the one the backend gives. */
export function useRoleTitle(
  roles: readonly RoleInfo[],
): (id: string) => string {
  const t = useTranslate();
  return useMemo(() => {
    const titles = new Map(roles.map(({ id, title }) => [id, title]));
    return (id: string) => {
      const message = roleMessage(id);
      return message ? t(message) : (titles.get(id) ?? id);
    };
  }, [roles, t]);
}
