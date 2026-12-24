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
      screen.getByText('Unsaved changes: Profile, Roles'),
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
      'Inherited from Editors',
    );
    fireEvent.click(role('Contributor'));
    press('Remove from Editors');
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
      name: /Add to a group/,
    });
    act(() => picker.focus());
    fireEvent.change(picker, { target: { value: 'site' } });
    fireEvent.click(
      await screen.findByRole('option', { name: 'Site Administrators' }),
    );
    expect(screen.getByText('Added when you save')).toBeInTheDocument();
    press('Undo the change to Site Administrators');
    expect(screen.queryByText('Added when you save')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(notify).not.toHaveBeenCalled();
    expect((await driver.getUser('anna')).groups).toHaveLength(1);
  });

  it('says through which groups the user is in a group', async () => {
    renderPanel('users/bob');
    const groups = await screen.findByRole('list', { name: 'Groups' });
    expect(
      within(groups)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'NewsroomRemove',
      'EditorsThrough Newsroom → Press office',
      'Press officeThrough Newsroom',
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
    press('Remove from Editors');
    press('Save');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      "The profile and roles couldn't be saved. You don't have permission to do this.",
    );
    expect(alert).toHaveTextContent('Refused by Plone');
    expect(notify).not.toHaveBeenCalled();
    // The groups were saved.
    expect(screen.getByText('Unsaved changes: Profile')).toBeInTheDocument();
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
      'Your changes to Anna Rossi will be lost: Profile.',
    );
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
    expect(
      (
        await within(dialog).findAllByText(
          'This user is a Manager. Only Managers can change them.',
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeDisabled();
    screen
      .getAllByRole('checkbox')
      .forEach((checkbox) => expect(checkbox).toBeDisabled());
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Send a password reset link' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete user' })).toBeDisabled();
  });

  it("doesn't let administrators lock themselves out", async () => {
    // marco is a Manager through a group.
    renderPanel('users/marco', {
      viewer: { id: 'marco', roles: ['Manager'], groups: ['Administrators'] },
    });
    await sheet('Marco Bianchi');
    expect(
      await screen.findByRole('button', { name: 'Remove from Administrators' }),
    ).toBeDisabled();
    expect(
      screen.getByText(
        'This would remove your own access to this control panel.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete user' })).toBeDisabled();
    expect(screen.getByText("You can't delete yourself.")).toBeInTheDocument();
  });

  it('sends a password reset link', async () => {
    const { driver, notify } = renderPanel('users/anna');
    const resetPassword = vi.spyOn(driver, 'resetPassword');
    await screen.findByRole('textbox', { name: 'Full name' });
    press('Send a password reset link');
    await waitFor(() => expect(notify).toHaveBeenCalled());
    expect(resetPassword).toHaveBeenCalledWith('anna');
  });

  it('deletes the user, always saying what goes with them', async () => {
    const driver = createUsersGroupsMockDriver();
    renderPanel('users/anna', { driver });
    await screen.findByRole('textbox', { name: 'Full name' });
    // Unsaved changes don't matter anymore.
    setText('Location', 'Bologna');
    press('Delete user');
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(
      dialog.getByRole('checkbox', { name: 'Also remove local roles' }),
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
      "The user couldn't be loaded. Not found: it may have been deleted.",
    );
  });
});

describe('the Add user dialog', () => {
  async function open(options: Parameters<typeof renderPanel>[1] = {}) {
    const app = renderPanel('users', options);
    fireEvent.click(await screen.findByRole('button', { name: 'Add user' }));
    await sheet('Add user');
    await screen.findByRole('combobox', { name: /Add to a group/ });
    return app;
  }
  const add = () => press('Add');

  it('adds a user who gets a link, and opens their sheet', async () => {
    const { driver } = await open();
    const createUser = vi.spyOn(driver, 'createUser');
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    setText('Full name', 'Mia Wolf');
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    add();
    await waitFor(() => expect(path()).toBe('/base/users/mia'));
    expect(createUser).toHaveBeenCalledWith({
      username: 'mia',
      email: 'mia@example.com',
      fullname: 'Mia Wolf',
      sendPasswordReset: true,
      roles: ['Member'],
      groups: [],
      properties: {},
    });
    await sheet('Mia Wolf');
  });

  it('sets a password', async () => {
    const { driver } = await open();
    const createUser = vi.spyOn(driver, 'createUser');
    setText('Email', 'mia@example.com');
    setText('Username', 'mia');
    fireEvent.click(
      screen.getByRole('radio', { name: 'Set the password now' }),
    );
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    fireEvent.change(
      screen.getByLabelText(/^Password/, { selector: 'input' }),
      {
        target: { value: 'a long password' },
      },
    );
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
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled();
  });

  it('keeps what was typed when Plone refuses it', async () => {
    await open();
    setText('Email', 'anna@example.com');
    setText('Username', 'anna');
    add();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "The user couldn't be added. Plone refused the change.",
    );
    expect(screen.getByRole('textbox', { name: 'Username' })).toHaveValue(
      'anna',
    );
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
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: 'mia was added, but not to these groups: Editors',
        variant: 'error',
      }),
    );
  });
});
