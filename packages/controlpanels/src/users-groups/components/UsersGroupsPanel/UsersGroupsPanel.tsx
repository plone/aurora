import { useState } from 'react';
import { Button, Link, Tab, TabList, TabPanel, Tabs } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import type { Message } from '../../../provider/messages';
import { messages } from '../../messages';
import {
  USERS_GROUPS_BASE_PATH,
  USERS_GROUPS_SECTIONS,
  USERS_GROUPS_SETTINGS_PATH,
  usersGroupsHref,
  type UsersGroupsSection,
} from '../../paths';
import { canAdminister } from '../../permissions';
import type { Viewer } from '../../types';
import { GroupsList } from '../GroupsList/GroupsList';
import { MembershipMatrix } from '../MembershipMatrix/MembershipMatrix';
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
  const [adding, setAdding] = useState<UsersGroupsSection>();
  const addingIn = (tab: UsersGroupsSection) => ({
    isAdding: adding === tab,
    onAddingChange: (isAdding: boolean) =>
      setAdding(isAdding ? tab : undefined),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
        <h1 className="m-0 text-2xl font-semibold">{t(messages.panelTitle)}</h1>
        <p className="col-span-full row-start-2 m-0 text-sm text-quanta-pigeon">
          {t(messages.panelDescription)}
          {canAdminister(viewer) && (
            <>
              {' '}
              <Link href={settingsHref}>{t(messages.panelSettings)}</Link>
            </>
          )}
        </p>
        {canAdminister(viewer) && section !== 'memberships' && (
          <Button
            variant="primary"
            accent
            className={`
              col-start-2 row-start-1
              max-sm:min-h-11
            `}
            onPress={() => setAdding(section)}
          >
            {t(section === 'users' ? messages.userAdd : messages.groupAdd)}
          </Button>
        )}
      </div>
      {canAdminister(viewer) ? (
        <Tabs selectedKey={section}>
          <TabList aria-label={t(messages.panelSections)}>
            {USERS_GROUPS_SECTIONS.map((tab) => (
              <Tab key={tab} id={tab} href={usersGroupsHref(basePath, tab)}>
                {t(SECTION_LABELS[tab])}
              </Tab>
            ))}
          </TabList>
          <TabPanel id="users" className="px-0">
            <UsersList
              viewer={viewer}
              basePath={basePath}
              settingsHref={settingsHref}
              openId={id}
              {...addingIn('users')}
            />
          </TabPanel>
          <TabPanel id="groups" className="px-0">
            <GroupsList
              viewer={viewer}
              basePath={basePath}
              settingsHref={settingsHref}
              openId={id}
              {...addingIn('groups')}
            />
          </TabPanel>
          <TabPanel id="memberships" className="px-0">
            <MembershipMatrix
              viewer={viewer}
              basePath={basePath}
              settingsHref={settingsHref}
            />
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
