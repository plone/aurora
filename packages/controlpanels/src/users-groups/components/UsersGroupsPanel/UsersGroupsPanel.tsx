import { Link, Tab, TabList, TabPanel, Tabs } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { messages } from '../../messages';
import {
  USERS_GROUPS_AVAILABLE_SECTIONS,
  USERS_GROUPS_BASE_PATH,
  USERS_GROUPS_SETTINGS_PATH,
  usersGroupsHref,
  type UsersGroupsSection,
} from '../../paths';
import { canAdminister } from '../../permissions';
import type { Viewer } from '../../types';
import { GroupsList } from '../GroupsList/GroupsList';
import { UsersList } from '../UsersList/UsersList';

export interface UsersGroupsPanelProps {
  /** The logged-in user: known before the panel mounts, so nothing loads for someone who can't use it. */
  viewer: Viewer;
  /** From the URL. */
  section?: UsersGroupsSection;
  /** The user or group whose sheet is open, from the URL. */
  id?: string;
  /** Where the control panel lives. Its sections are below it. */
  basePath?: string;
  /** The app's users and groups settings form. */
  settingsHref?: string;
}

const SECTION_LABELS: Record<UsersGroupsSection, Message> = {
  users: messages.sectionUsers,
  groups: messages.sectionGroups,
  memberships: messages.sectionMemberships,
};

/**
 * The users and groups control panel: its header and its sections, each at
 * its own URL.
 */
export function UsersGroupsPanel({
  viewer,
  section = 'users',
  id,
  basePath = USERS_GROUPS_BASE_PATH,
  settingsHref = USERS_GROUPS_SETTINGS_PATH,
}: UsersGroupsPanelProps) {
  const t = useTranslate();
  const current = USERS_GROUPS_AVAILABLE_SECTIONS.includes(section)
    ? section
    : 'users';
  const openId = current === section ? id : undefined;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-2xl font-semibold">
            {t(messages.panelTitle)}
          </h1>
          <p className="m-0 text-sm text-quanta-pigeon">
            {t(messages.panelDescription)}
          </p>
        </div>
        {canAdminister(viewer) && (
          <Link href={settingsHref}>{t(messages.panelSettings)}</Link>
        )}
      </div>
      {canAdminister(viewer) ? (
        <Tabs selectedKey={current}>
          <TabList aria-label={t(messages.panelSections)}>
            {USERS_GROUPS_AVAILABLE_SECTIONS.map((tab) => (
              <Tab key={tab} id={tab} href={usersGroupsHref(basePath, tab)}>
                {t(SECTION_LABELS[tab])}
              </Tab>
            ))}
          </TabList>
          <TabPanel id="users" className="px-0">
            <UsersList viewer={viewer} basePath={basePath} openId={openId} />
          </TabPanel>
          <TabPanel id="groups" className="px-0">
            <GroupsList viewer={viewer} basePath={basePath} openId={openId} />
          </TabPanel>
        </Tabs>
      ) : (
        <p role="alert" className="m-0 text-sm">
          {t(messages.reasonNoAccess)}
        </p>
      )}
    </div>
  );
}
