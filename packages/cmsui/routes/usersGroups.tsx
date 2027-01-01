import {
  data,
  redirect,
  useLoaderData,
  type LinksFunction,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import {
  ploneClientContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import {
  UsersGroupsPanel,
  canAdminister,
  isUsersGroupsSection,
  toUsersGroupsCapabilities,
  usersGroupsHref,
} from '@plone/controlpanels';
import { Plug } from '@plone/layout/components/Pluggable';
import { Container } from '@plone/quanta';
import toastStylesheet from '@plone/components/src/styles/basic/Toast.css?url';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import UsersGroupsProviders from '../components/UsersGroups/UsersGroupsProviders';
import { restApiBackend } from '../helpers/restApiBackend';
import { toViewer } from '../helpers/usersGroupsBackend';
import {
  USERS_GROUPS_PATH,
  USERS_GROUPS_SETTINGS,
} from '../helpers/usersGroupsPath';

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: toastStylesheet },
];

export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  const user = context.get(ploneUserContext);
  if (!user || !canAdminister(user)) {
    throw data(null, {
      status: 403,
      statusText: 'You need the Manager or Site Administrator role.',
    });
  }
  const { section } = params;
  if (!isUsersGroupsSection(section)) {
    throw redirect(usersGroupsHref(USERS_GROUPS_PATH, 'users'));
  }

  const cli = context.get(ploneClientContext);
  const [backend, viewer] = await Promise.all([
    restApiBackend(cli),
    toViewer(cli, user),
  ]);
  return {
    section,
    id: params.id,
    viewer,
    capabilities: toUsersGroupsCapabilities(backend),
  };
}

/**
 * The users and groups control panel,
 * `/@@controlpanel/users-groups/{section}[/{id}]`. The screens come from
 * `@plone/controlpanels`, which also runs in Volto.
 */
export default function UsersGroups() {
  const { section, id, viewer, capabilities } = useLoaderData<typeof loader>();
  return (
    <main>
      <Plug pluggable="toolbar-top" id="button-back">
        <ToolbarBackButton href="/@@controlpanel" />
      </Plug>
      <Container
        width="default"
        // On a small screen the CMS toolbar is at the bottom, 64px high.
        className={`
          route-controlpanel py-6
          max-md:px-4 max-md:pb-24
          max-md:[--users-groups-bottom:calc(72px+env(safe-area-inset-bottom,0px))]
        `}
      >
        <UsersGroupsProviders capabilities={capabilities}>
          <UsersGroupsPanel
            viewer={viewer}
            section={section}
            id={id}
            basePath={USERS_GROUPS_PATH}
            settingsHref={USERS_GROUPS_SETTINGS}
          />
        </UsersGroupsProviders>
      </Container>
    </main>
  );
}
