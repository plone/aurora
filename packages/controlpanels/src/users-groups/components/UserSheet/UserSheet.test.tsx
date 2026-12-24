import {
  act,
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

/** A small list: what's behind the sheet is tested with the panel. */
const mockDriver = (options: UsersGroupsMockOptions = {}) => {
  const driver = createUsersGroupsMockDriver(options);
  const { searchUsers } = driver;
  driver.searchUsers = (query) => searchUsers({ ...query, limit: 12 });
  return driver;
};

function renderPanel(
  path: string,
  {
    driver = mockDriver(),
    viewer = MANAGER,
  }: { driver?: UsersGroupsDriver; viewer?: Viewer } = {},
) {
  const notify = vi.fn<Notify>();
  function App() {
    const app = useMemoryNavigation(`/base/${path}`);
    const [, , , id] = app.path.split('/');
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
const sheet = (name: string) => screen.findByRole('dialog', { name });
const press = (
  name: string | RegExp,
  inside = screen as { getByRole: typeof screen.getByRole },
) => fireEvent.click(inside.getByRole('button', { name }));
const setText = (label: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: label }), {
    target: { value },
  });
const role = (name: string) => screen.getByRole('checkbox', { name });

describe('the user sheet', () => {
  it('opens from the list, and goes back to it', async () => {
    renderPanel('users');
    fireEvent.click(await screen.findByText('Anna Rossi'));
    const dialog = await sheet('Anna Rossi');
    expect(path()).toBe('/base/users/anna');
    await within(dialog).findByRole('heading', { name: 'Roles' });
    // On a busy machine, the focus may still be on its way in.
    await waitFor(() =>
      expect(dialog).toContainElement(document.activeElement as HTMLElement),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(path()).toBe('/base/users');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('saves only what changed', async () => {
    const { driver, notify } = renderPanel('users/anna');
    const updateUser = vi.spyOn(driver, 'updateUser');
    const changeMemberships = vi.spyOn(driver, 'changeMemberships');
    await sheet('Anna Rossi');
    await screen.findByRole('textbox', { name: 'Full name' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

    setText('Location', 'Bologna');
    fireEvent.click(role('Contributor'));
    expect(
      screen.getByText('Unsaved changes in Profile, Roles'),
    ).toBeInTheDocument();
    press('Save');

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: 'Anna Rossi saved',
        variant: 'success',
      }),
    );
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(updateUser).toHaveBeenCalledWith('anna', {
      properties: { location: 'Bologna' },
      roles: { Contributor: true },
    });
    expect(changeMemberships).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(role('Contributor')).toBeChecked();
  });

  it("doesn't turn an inherited role into a direct one", async () => {
    const { driver, notify } = renderPanel('users/anna');
    await screen.findByRole('textbox', { name: 'Full name' });
    expect(role('Editor')).toBeChecked();
    expect(role('Editor')).toBeDisabled();
    expect(role('Editor')).toHaveAccessibleDescription(
      /^Inherited from Editors\./,
    );
    fireEvent.click(role('Contributor'));
    press('Remove Editors');
    press('Save');
    await waitFor(() => expect(notify).toHaveBeenCalled());

    const saved = await driver.getUser('anna');
    expect(saved.roles.map((item) => item.role)).toEqual([
      'Contributor',
      'Reviewer',
    ]);
    expect(saved.groups).toEqual([]);
  });

  it('adds to a group, and can undo it', async () => {
    const { driver, notify } = renderPanel('users/anna');
    const picker = await screen.findByRole('combobox', {
      name: /Add to group/,
    });
    act(() => picker.focus());
    fireEvent.change(picker, { target: { value: 'site' } });
    fireEvent.click(
      await screen.findByRole('option', { name: 'Site Administrators' }),
    );
    expect(screen.getByText('Site Administrators · new')).toBeInTheDocument();
    press('Remove Site Administrators · new');
    expect(screen.queryByText('Site Administrators · new')).toBeNull();
    press('Remove Editors');
    expect(screen.getByText('Removed when you save')).toBeInTheDocument();
    press('Undo the change to Editors');
    expect(screen.queryByText('Removed when you save')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(notify).not.toHaveBeenCalled();
    expect((await driver.getUser('anna')).groups).toHaveLength(1);
  });

  it('says through which groups the user is in a group', async () => {
    renderPanel('users/bob');
    const groups = await screen.findByRole('list', {
      name: 'Through other groups',
    });
    expect(
      screen.getByRole('button', { name: 'Remove Newsroom' }),
    ).toBeInTheDocument();
    expect(
      within(groups)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Editorsvia Press office → Newsroom',
      'Press officevia Newsroom',
    ]);
  });

  it('keeps what failed, with the reason', async () => {
    const driver = mockDriver();
    vi.spyOn(driver, 'updateUser').mockRejectedValue(
      Object.assign(new Error('Refused by Plone'), { status: 403 }),
    );
    const { notify } = renderPanel('users/anna', { driver });
    await screen.findByRole('textbox', { name: 'Full name' });
    setText('Location', 'Bologna');
    press('Remove Editors');
    press('Save');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      "The profile and roles couldn't be saved. You don't have permission to do this.",
    );
    expect(alert).toHaveTextContent('Refused by Plone');
    expect(notify).not.toHaveBeenCalled();
    // The groups were saved.
    expect(screen.getByText('Unsaved changes in Profile')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Location' })).toHaveValue(
      'Bologna',
    );
  });

  it('asks before leaving with unsaved changes', async () => {
    renderPanel('users/anna');
    await screen.findByRole('textbox', { name: 'Full name' });
    setText('Location', 'Bologna');
    press('Close');
    const question = await screen.findByRole('alertdialog');
    expect(question).toHaveTextContent(
      "You changed Anna Rossi but didn't save.",
    );
    expect(question).toHaveTextContent('Location: Bologna');
    expect(path()).toBe('/base/users/anna');
    press('Keep editing', within(question));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByRole('textbox', { name: 'Location' })).toHaveValue(
      'Bologna',
    );

    press('Close');
    press('Discard changes', within(await screen.findByRole('alertdialog')));
    expect(path()).toBe('/base/users');
    // Opened by its URL, so there's no element to give the focus back to.
    await waitFor(() =>
      expect(
        screen.getByText('Anna Rossi').closest('[role=row]'),
      ).toHaveFocus(),
    );
  });

  it('shows a Manager to a Site Administrator, without changing them', async () => {
    renderPanel('users/marco', { viewer: SITE_ADMIN });
    const dialog = await sheet('Marco Bianchi');
    await within(dialog).findByText('Read-only for you');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute(
      'readonly',
    );
    screen
      .getAllByRole('checkbox')
      .forEach((checkbox) => expect(checkbox).toBeDisabled());
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Send password reset link' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete user…' })).toBeDisabled();
  });

  it("doesn't let administrators lock themselves out", async () => {
    // marco is a Manager through a group.
    renderPanel('users/marco', {
      viewer: { id: 'marco', roles: ['Manager'], groups: ['Administrators'] },
    });
    await sheet('Marco Bianchi');
    await screen.findByText('This is your account');
    expect(
      screen.getAllByText('This would remove your own access to Site setup.')
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: 'Remove Administrators' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete user…' })).toBeDisabled();
    expect(
      screen.getByText("You can't delete your own account."),
    ).toBeInTheDocument();
  });

  it('sends a password reset link', async () => {
    const { driver, notify } = renderPanel('users/anna');
    const resetPassword = vi.spyOn(driver, 'resetPassword');
    await screen.findByRole('textbox', { name: 'Full name' });
    press('Send password reset link');
    await waitFor(() => expect(notify).toHaveBeenCalled());
    expect(resetPassword).toHaveBeenCalledWith('anna');
  });

  it("keeps the last Manager for Plone's own admin, also when they became it meanwhile", async () => {
    const driver = createUsersGroupsMockDriver();
    await driver.updateUser('alice', { roles: { Manager: true } });
    renderPanel('users/alice', { driver });
    await screen.findByRole('textbox', { name: 'Full name' });
    press('Delete user…');
    const dialog = within(await screen.findByRole('alertdialog'));
    // The page still believes that Marco is a Manager too.
    await driver.deleteUsers(['marco']);
    press('Delete user', dialog);
    expect(
      await dialog.findByText(/The site would have no Manager left\./),
    ).toBeInTheDocument();
    expect(driver.deleteUsersCalls.map(({ ids }) => ids)).toEqual([['marco']]);
  });

  it('deletes the user, always saying what goes with them', async () => {
    const driver = createUsersGroupsMockDriver();
    renderPanel('users/anna', { driver });
    await screen.findByRole('textbox', { name: 'Full name' });
    // Unsaved changes don't matter anymore.
    setText('Location', 'Bologna');
    press('Delete user…');
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(
      dialog.getByRole('checkbox', { name: 'Also remove their local roles' }),
    ).toBeChecked();
    expect(dialog.getAllByRole('checkbox')).toHaveLength(1);
    press('Delete user', dialog);
    await waitFor(() => expect(path()).toBe('/base/users'));
    expect(driver.deleteUsersCalls).toEqual([
      { ids: ['anna'], deleteLocalRoles: true, deleteMemberAreas: false },
    ]);
    await waitFor(() => expect(screen.queryByText('Anna Rossi')).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Users' })).toHaveFocus(),
    );
  });

  it('says when the user is not there', async () => {
    renderPanel('users/nobody');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /The user couldn't be loaded\.\s*Not found: it may have been deleted\./,
    );
  });
});

describe('the Add user dialog', () => {
  async function open(options: Parameters<typeof renderPanel>[1] = {}) {
    const app = renderPanel('users', options);
    fireEvent.click(await screen.findByRole('button', { name: 'Add user' }));
    await sheet('Add user');
    await screen.findByRole('combobox', { name: /Add to group/ });
    return app;
  }
  const add = () => press('Create user');

  it('adds a user who gets a link, and shows them first', async () => {
    const { driver, notify } = await open();
    const createUser = vi.spyOn(driver, 'createUser');
    expect(screen.getByRole('button', { name: 'Create user' })).toBeDisabled();
    setText('Full name', 'Mia Wolf');
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    add();
    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser).toHaveBeenCalledWith({
      username: 'mia',
      email: 'mia@example.com',
      fullname: 'Mia Wolf',
      sendPasswordReset: true,
      roles: ['Member'],
      groups: [],
      properties: {},
    });
    await waitFor(() =>
      expect(screen.getAllByRole('row')[1]).toHaveTextContent('Mia WolfNew'),
    );
    expect(notify).toHaveBeenCalledWith({
      title: 'Mia Wolf created',
      variant: 'success',
    });
  });

  it('sets a password', async () => {
    const { driver } = await open();
    const createUser = vi.spyOn(driver, 'createUser');
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    fireEvent.click(
      screen.getByRole('radio', { name: 'Set the password now' }),
    );
    expect(screen.getByRole('button', { name: 'Create user' })).toBeDisabled();
    const setPassword = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), {
        target: { value },
      });
    setPassword(/^Password/, 'a long password');
    setPassword(/^Confirm password/, 'another password');
    expect(screen.getByRole('button', { name: 'Create user' })).toBeDisabled();
    setPassword(/^Confirm password/, 'a long password');
    add();
    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0]).toMatchObject({
      password: 'a long password',
      sendPasswordReset: false,
    });
  });

  it('has no username with the email as login', async () => {
    const settings = {
      ...(await createUsersGroupsMockDriver().getSettings()),
      useEmailAsLogin: true,
    };
    await open({ driver: mockDriver({ data: { settings } }) });
    expect(screen.queryByRole('textbox', { name: 'Username' })).toBeNull();
    setText('Email', 'mia@example.com');
    expect(screen.getByRole('button', { name: 'Create user' })).toBeEnabled();
  });

  it('keeps what was typed when Plone refuses it', async () => {
    const driver = mockDriver();
    driver.createUser = () =>
      Promise.reject(Object.assign(new Error('No'), { status: 400 }));
    await open({ driver });
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    add();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /The user couldn't be added\.\s*Plone refused the change\./,
    );
    expect(screen.getByRole('textbox', { name: 'Username' })).toHaveValue(
      'mia',
    );
  });

  it('says when the username is taken', async () => {
    await open();
    setText('Email', 'anna@example.com');
    setText('Username', 'anna');
    await screen.findByText('This username is already taken.');
    expect(screen.getByRole('button', { name: 'Create user' })).toBeDisabled();
  });

  it('says which groups the new user is not in', async () => {
    const driver = mockDriver();
    const { createUser } = driver;
    driver.createUser = async (input) => ({
      ...(await createUser(input)),
      memberships: {
        succeeded: [],
        skipped: [],
        failed: [{ id: 'Editors', status: 400, details: 'No' }],
      },
    });
    const { notify } = await open({ driver });
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    add();
    await screen.findByText('User created. Not added to: Editors');
    expect(notify).not.toHaveBeenCalled();
  });
});
