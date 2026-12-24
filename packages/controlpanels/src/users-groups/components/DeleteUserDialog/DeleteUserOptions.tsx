import { Checkbox } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useUsersGroupsDriver } from '../../driver';
import { messages } from '../../messages';
import type { UsersGroupsSettings } from '../../types';

export interface DeleteUserChoices {
  deleteLocalRoles: boolean;
  deleteMemberAreas: boolean;
}

/** As Plone does it, but never deleting content without being asked to. */
export const DELETE_USER_DEFAULTS: DeleteUserChoices = {
  deleteLocalRoles: true,
  deleteMemberAreas: false,
};

/** What goes with a deleted user, where the backend can clean up. */
export function DeleteUserOptions({
  settings,
  value,
  onChange,
}: {
  settings: Pick<UsersGroupsSettings, 'userFolders'>;
  value: DeleteUserChoices;
  onChange: (value: DeleteUserChoices) => void;
}) {
  const t = useTranslate();
  const { localRolesCleanup } = useUsersGroupsDriver().capabilities;
  if (!localRolesCleanup) return null;
  return (
    <>
      <Checkbox
        isSelected={value.deleteLocalRoles}
        onChange={(deleteLocalRoles) =>
          onChange({ ...value, deleteLocalRoles })
        }
        description={t(messages.userDeleteLocalRolesHelp)}
      >
        {t(messages.userDeleteLocalRoles)}
      </Checkbox>
      {settings.userFolders && (
        <Checkbox
          isSelected={value.deleteMemberAreas}
          onChange={(deleteMemberAreas) =>
            onChange({ ...value, deleteMemberAreas })
          }
        >
          {t(messages.userDeleteFolder)}
        </Checkbox>
      )}
    </>
  );
}
