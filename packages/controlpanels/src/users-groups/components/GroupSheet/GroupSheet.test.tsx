import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  ControlPanelsProvider,
  type Notify,
} from '../../../provider/ControlPanelsProvider';
import {
  UsersGroupsDriverProvider,
  type UsersGroupsDriver,
} from '../../driver';
import {
  createUsersGroupsMockDriver,
  type UsersGroupsMockOptions,
} from '../../mock/createMockDriver';
import { settings } from '../../mock/fixtures/settings';
import type { UsersGroupsSection } from '../../paths';
import { useMemoryNavigation } from '../../stories/memoryNavigation';
import type { Viewer } from '../../types';
import { UsersGroupsPanel } from '../UsersGroupsPanel/UsersGroupsPanel';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 30_000 });

const MANAGER: Viewer = { id: 'admin', roles: ['Manager'], groups: [] };
const SITE_ADMIN: Viewer = {
  id: 'sara',
  roles: ['Site Administrator'],
  groups: [],
};

// React Aria's Sheet observes its snap points, which jsdom doesn't support.
beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
});

function renderPanel(
  path: string,
  {
    options,
    driver = createUsersGroupsMockDriver(options),
    viewer = MANAGER,
  }: {
    options?: UsersGroupsMockOptions;
    driver?: UsersGroupsDriver;
    viewer?: Viewer;
  } = {},
) {
  const notify = vi.fn<Notify>();
  function App() {
    const app = useMemoryNavigation(`/base/${path}`);
    const [, , section, id] = app.path.split('/');
    return (
      <ControlPanelsProvider
        navigate={app.navigate}
        useBlocker={app.useBlocker}
        notify={notify}
      >
        <UsersGroupsDriverProvider driver={driver}>
          <output data-testid="path">{app.path}</output>
          <UsersGroupsPanel
            viewer={viewer}
            basePath="/base"
            section={section as UsersGroupsSection}
            id={id && decodeURIComponent(id)}
          />
        </UsersGroupsDriverProvider>
      </ControlPanelsProvider>
    );
  }
  render(<App />);
  return { driver, notify };
}

const path = () => screen.getByTestId('path').textContent;
/** A group's sheet, once it has loaded. */
const sheet = async (name: string) => {
  const dialog = await screen.findByRole('dialog', { name });
  await within(dialog).findByRole('heading', { name: 'Roles' });
  return within(dialog);
};
const field = (name: string) => screen.getByRole('textbox', { name });
const setText = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.click(button(name));
const role = (name: string) => screen.getByRole('checkbox', { name });
const search = async (value: string) => {
  const input = screen.getByRole('combobox', { name: /Add members/ });
  input.focus();
  fireEvent.change(input, { target: { value } });
};

describe('the Groups tab', () => {
  it('keeps the logged-in users first, and says where roles come from', async () => {
    renderPanel('groups');
    await screen.findByRole('row', { name: /Newsroom/ });
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Logged-in users');
    const newsroom = screen.getByRole('row', { name: /Newsroom/ });
    expect(
      within(newsroom).getByRole('button', {
        name: 'Editor. Inherited from Editors',
      }),
    ).toBeInTheDocument();
    expect(newsroom).toHaveTextContent('Contributor');
  });

  it('lists nothing with many groups until there is a search', async () => {
    const driver = createUsersGroupsMockDriver({
      data: { settings: { ...settings, manyGroups: true } },
    });
    const searchGroups = vi.spyOn(driver, 'searchGroups');
    const graph = vi.spyOn(driver, 'listGroupGraph');
    renderPanel('groups', { driver });
    await screen.findByText('Search to list groups');
    expect(searchGroups).not.toHaveBeenCalled();
    expect(graph).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'press' },
    });
    await screen.findByRole('row', { name: /Press office/ });
  });

  it('adds a group and opens it', async () => {
    const { driver, notify } = renderPanel('groups');
    fireEvent.click(await screen.findByRole('button', { name: 'Add group' }));
    await screen.findByRole('dialog', { name: 'Add group' });
    expect(button('Create group')).toBeDisabled();
    setText('Title', 'Web team');
    // Suggested from the title.
    expect(field('Group id')).toHaveValue('web-team');
    fireEvent.click(role('Reviewer'));
    press('Create group');
    await sheet('Web team');
    expect(path()).toBe('/base/groups/web-team');
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Web team created' }),
    );
    expect(await driver.getGroup('web-team')).toMatchObject({
      title: 'Web team',
      email: '',
      roles: ['Reviewer'],
    });
  });

  it('says when the id is taken', async () => {
    renderPanel('groups');
    fireEvent.click(await screen.findByRole('button', { name: 'Add group' }));
    await screen.findByRole('dialog', { name: 'Add group' });
    setText('Title', 'Editors again');
    setText('Group id', 'Editors');
    await screen.findByText('A group with this id already exists.');
    expect(button('Create group')).toBeDisabled();
    // An id of one's own isn't replaced by a suggestion.
    setText('Group id', 'editors-2');
    setText('Title', 'More editors');
    expect(field('Group id')).toHaveValue('editors-2');
    expect(button('Create group')).toBeEnabled();
  });

  it('keeps what was typed when Plone refuses it', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.createGroup = () =>
      Promise.reject(Object.assign(new Error('No'), { status: 400 }));
    renderPanel('groups', { driver });
    fireEvent.click(await screen.findByRole('button', { name: 'Add group' }));
    await screen.findByRole('dialog', { name: 'Add group' });
    setText('Title', 'Web team');
    press('Create group');
    await screen.findByText(/The group couldn't be added/);
    expect(field('Title')).toHaveValue('Web team');
  });

  it('filters by a role, also through another group', async () => {
    renderPanel('groups');
    await screen.findByRole('row', { name: /Newsroom/ });
    fireEvent.click(screen.getByRole('button', { name: /Role/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Editor' }));
    expect(screen.getByRole('row', { name: /Newsroom/ })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /^.*Reviewers/ })).toBeNull();
  });
});

describe('the group sheet', () => {
  it("saves the group's own roles, never its parents'", async () => {
    const { driver, notify } = renderPanel('groups/Newsroom');
    const updateGroup = vi.spyOn(driver, 'updateGroup');
    await sheet('Newsroom');
    expect(role('Editor')).toBeChecked();
    expect(role('Editor')).toBeDisabled();
    fireEvent.click(role('Reviewer'));
    setText('Title', 'News desk');
    press('Save');
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'News desk saved' }),
      ),
    );
    expect(updateGroup).toHaveBeenCalledWith('Newsroom', {
      title: 'News desk',
      roles: ['Contributor', 'Reviewer'],
    });
    await sheet('News desk');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it("doesn't let the email be emptied, as Plone would ignore it", async () => {
    renderPanel('groups/Editors');
    await sheet('Editors');
    setText('Email', '');
    expect(field('Email')).toBeInvalid();
    expect(button('Save')).toBeDisabled();
    setText('Email', 'editors@example.com');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('says what Plone did not save, and keeps it', async () => {
    const driver = createUsersGroupsMockDriver();
    const { updateGroup } = driver;
    driver.updateGroup = async (id, { title }) => ({
      ...(await updateGroup(id, { title })),
      notSaved: ['description'],
    });
    const { notify } = renderPanel('groups/Editors', { driver });
    await sheet('Editors');
    setText('Title', 'Writers');
    setText('Description', 'They write');
    press('Save');
    await screen.findByText(/didn't save these changes: Description/);
    expect(field('Title')).toHaveValue('Writers');
    expect(field('Description')).toHaveValue('They write');
    expect(button('Save')).toBeEnabled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('adds a user at once, keeping unsaved properties', async () => {
    const { driver } = renderPanel('groups/Editors');
    await sheet('Editors');
    setText('Description', 'Not saved yet');
    await search('bianchi');
    fireEvent.click(await screen.findByRole('option', { name: /Bob Bianchi/ }));
    await screen.findByRole('button', { name: 'Remove Bob Bianchi' });
    expect((await driver.getGroup('Editors')).members).toContainEqual({
      id: 'bob',
      title: 'Bob Bianchi',
      type: 'user',
    });
    expect(field('Description')).toHaveValue('Not saved yet');
  });

  it("doesn't offer a group that would end up inside itself", async () => {
    renderPanel('groups/Newsroom');
    await sheet('Newsroom');
    await search('editors');
    const option = await screen.findByRole('option', { name: /Editors/ });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    expect(option).toHaveTextContent('This would put the group inside itself.');
  });

  it('removes a member group', async () => {
    const { driver } = renderPanel('groups/Editors');
    const dialog = await sheet('Editors');
    expect(dialog.getByText('Group · 1 member')).toBeInTheDocument();
    press('Remove Press office');
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Remove Press office' }),
      ).toBeNull(),
    );
    expect(await driver.getGroup('Press office')).toMatchObject({ roles: [] });
  });

  it('keeps a member that could not be removed, with the reason', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.changeMembers = () =>
      Promise.reject(Object.assign(new Error('No'), { status: 403 }));
    renderPanel('groups/Editors', { driver });
    await sheet('Editors');
    press('Remove Anna Rossi');
    await screen.findByText(/Anna Rossi couldn't be removed/);
    expect(button('Remove Anna Rossi')).toBeEnabled();
  });

  it('keeps unsaved changes when the group cannot be read again', async () => {
    const driver = createUsersGroupsMockDriver();
    renderPanel('groups/Editors', { driver });
    await sheet('Editors');
    setText('Description', 'Not saved yet');
    const { getGroup } = driver;
    driver.getGroup = () => Promise.reject(new Error('Service unavailable'));
    press('Remove Anna Rossi');
    await screen.findByText(/The group couldn't be loaded/);
    expect(field('Description')).toHaveValue('Not saved yet');
    driver.getGroup = getGroup;
    press('Try again');
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Remove Anna Rossi' }),
      ).toBeNull(),
    );
    expect(field('Description')).toHaveValue('Not saved yet');
  });

  it('shows member groups without changing them when the backend cannot', async () => {
    renderPanel('groups/Editors', {
      options: { capabilities: { nestedGroups: false } },
    });
    const dialog = await sheet('Editors');
    expect(dialog.getByText('Press office')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Remove Press office' }),
    ).toBeNull();
    expect(button('Remove Anna Rossi')).toBeEnabled();
    await search('press');
    await screen.findByText('Nobody found.');
  });

  it("doesn't let administrators leave the group that gives them access", async () => {
    const { driver } = renderPanel('groups/Administrators', {
      viewer: { id: 'marco', roles: ['Manager'], groups: ['Administrators'] },
    });
    await driver.getSettings();
    await sheet('Administrators');
    expect(button('Remove Marco Bianchi')).toBeDisabled();
    expect(role('Manager')).toBeDisabled();
    expect(button('Delete group…')).toBeDisabled();
  });

  it('keeps a Manager group from a Site Administrator', async () => {
    renderPanel('groups/Administrators', {
      viewer: SITE_ADMIN,
      options: { actingAs: 'siteAdministrator' },
    });
    const dialog = await sheet('Administrators');
    expect(
      dialog.getAllByText(/Only Managers can change its roles/).length,
    ).toBeGreaterThan(0);
    expect(field('Title')).toBeEnabled();
    expect(role('Reviewer')).toBeDisabled();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(button('Delete group…')).toBeDisabled();
  });

  it('shows the logged-in users read-only', async () => {
    renderPanel('groups/AuthenticatedUsers');
    const dialog = await sheet('Logged-in users');
    expect(field('Title')).toHaveAttribute('readonly');
    expect(dialog.queryByRole('checkbox')).toBeNull();
    expect(dialog.queryByRole('heading', { name: 'Members' })).toBeNull();
    expect(dialog.queryByRole('button', { name: /^Delete group/ })).toBeNull();
  });

  it('shows more of a long list of members', async () => {
    const driver = createUsersGroupsMockDriver();
    const ids = (await driver.searchUsers({ limit: 100 })).items.map(
      ({ id }) => id,
    );
    const { getGroup } = driver;
    // As if a page were 5 members per 50.
    driver.getGroup = (id, { membersLimit = 50 } = {}) =>
      getGroup(id, { membersLimit: membersLimit / 10 });
    await driver.changeMembers(
      'Newsroom',
      Object.fromEntries(ids.slice(0, 8).map((id) => [id, true])),
    );
    renderPanel('groups/Newsroom', { driver });
    const dialog = await sheet('Newsroom');
    expect(dialog.getAllByRole('listitem')).toHaveLength(5);
    press('Show more');
    await waitFor(() =>
      expect(dialog.getAllByRole('listitem').length).toBeGreaterThan(5),
    );
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('deletes the group, also with unsaved changes', async () => {
    const { driver } = renderPanel('groups/Editors');
    await sheet('Editors');
    setText('Title', 'Writers');
    press('Delete group…');
    const question = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(question).getByRole('button', { name: 'Delete group' }),
    );
    await waitFor(() => expect(path()).toBe('/base/groups'));
    await expect(driver.getGroup('Editors')).rejects.toThrow();
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /^Editors/ })).toBeNull(),
    );
  });
});
