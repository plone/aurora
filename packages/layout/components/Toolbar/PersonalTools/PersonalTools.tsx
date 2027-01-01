import { ToolbarMenu } from '../ToolbarMenu';
import {
  UserIcon,
  MixerIcon,
  OutIcon,
  SecurityIcon,
  SettingsIcon,
} from '@plone/icons';
import {
  Header,
  Menu,
  MenuItem,
  MenuSection,
  Text,
  VisuallyHidden,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import styles from './PersonalTools.css?inline';

interface PersonalToolsProps {
  user: {
    fullname?: string;
    username?: string;
    id?: string;
    email?: string;
    portrait?: string | null;
  } | null;
  actions?: {
    user?: { id: string }[];
    personal_tools?: { id: string; title: string; url: string }[];
  };
}

export function PersonalTools({ user, actions }: PersonalToolsProps) {
  const { t } = useTranslation();
  const name = user?.fullname || user?.username || user?.id;
  const canManageSite = actions?.user?.some(
    (action) => action.id === 'plone_setup',
  );
  // Log out is always shown next to the user name, so skip the backend action.
  const personalActions = actions?.personal_tools?.filter(
    (action) => action.id !== 'logout',
  );

  return (
    <ToolbarMenu
      mobileSheet
      icon={<UserIcon />}
      triggerLabel={t('layout.personalTools.label', {
        defaultValue: 'Personal tools',
      })}
      styles={styles}
      placement="right bottom"
    >
      <Menu
        className="toolbar-menu personal-tools-menu"
        aria-label={t('layout.personalTools.label', {
          defaultValue: 'Personal tools',
        })}
      >
        <MenuSection className="personal-tools-identity">
          <Header className="user-name">
            {name}
            {user?.email && user.email !== name ? ` — ${user.email}` : ''}
          </Header>
          <MenuItem
            id="logout-header"
            className="personal-tools-logout"
            href="/logout"
            textValue={t('layout.personalTools.logout', {
              defaultValue: 'Log out',
            })}
          >
            <OutIcon color="--quanta-candy" />
            <VisuallyHidden>
              {t('layout.personalTools.logout', {
                defaultValue: 'Log out',
              })}
            </VisuallyHidden>
          </MenuItem>
        </MenuSection>
        <MenuSection className="personal-tools-avatar-section">
          <Header>
            <VisuallyHidden>
              {t('layout.personalTools.profile', {
                defaultValue: 'Edit your Profile',
              })}
            </VisuallyHidden>
            <div className="personal-tools-avatar personal-tools-profile">
              {user?.portrait ? (
                <img
                  className="personal-tools-portrait"
                  src={user.portrait}
                  alt=""
                />
              ) : (
                <UserIcon aria-hidden="true" />
              )}
            </div>
          </Header>

          {personalActions?.length ? (
            personalActions.map((action) => (
              <MenuItem
                key={action.id}
                id={action.id}
                href={action.url}
                textValue={action.title}
              >
                <Text slot="label">{action.title}</Text>
              </MenuItem>
            ))
          ) : (
            <>
              <MenuItem
                href="/@@personal-information"
                textValue={t('layout.personalTools.profile', {
                  defaultValue: 'Edit your Profile',
                })}
                className="personal-tools-profile"
              >
                <Text slot="label">
                  {t('layout.personalTools.profile', {
                    defaultValue: 'Edit your Profile',
                  })}
                </Text>
              </MenuItem>
              <MenuItem
                href="/@@personal-preferences"
                textValue={t('layout.personalTools.preferences', {
                  defaultValue: 'Preferences',
                })}
              >
                <MixerIcon />
                <Text slot="label">
                  {t('layout.personalTools.preferences', {
                    defaultValue: 'Preferences',
                  })}
                </Text>
              </MenuItem>
              <MenuItem
                href="/@@change-password"
                textValue={t('layout.personalTools.changePassword', {
                  defaultValue: 'Change password',
                })}
              >
                <SecurityIcon />
                <Text slot="label">
                  {t('layout.personalTools.changePassword', {
                    defaultValue: 'Change password',
                  })}
                </Text>
              </MenuItem>
              {canManageSite && (
                <MenuItem
                  href="/@@controlpanel"
                  textValue={t('layout.personalTools.siteSetup', {
                    defaultValue: 'Site setup',
                  })}
                >
                  <SettingsIcon />
                  <Text slot="label">
                    {t('layout.personalTools.siteSetup', {
                      defaultValue: 'Site setup',
                    })}
                  </Text>
                </MenuItem>
              )}
            </>
          )}
        </MenuSection>
      </Menu>
    </ToolbarMenu>
  );
}
