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
import { UsersGroupsDriverProvider } from '../../driver';
import { createUsersGroupsMockDriver } from '../../mock/createMockDriver';
import type { UsersGroupsSettings } from '../../types';
import { UsersGroupsPanel } from '../UsersGroupsPanel/UsersGroupsPanel';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => window.history.replaceState({ key: 'app' }, '', '/x'));

function renderMatrix(driver = createUsersGroupsMockDriver()) {
  const notify = vi.fn<Notify>();
  render(
    <ControlPanelsProvider navigate={vi.fn()} notify={notify}>
      <UsersGroupsDriverProvider driver={driver}>
        <UsersGroupsPanel
          viewer={{ id: 'admin', roles: ['Manager'], groups: [] }}
          section="memberships"
        />
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>,
  );
  return { driver, notify };
}

const withSettings = async (changes: Partial<UsersGroupsSettings>) => {
  const driver = createUsersGroupsMockDriver();
  const settings = { ...(await driver.getSettings()), ...changes };
  driver.getSettings = () => Promise.resolve(settings);
  return driver;
};
const cell = (name: string) => screen.findByRole('checkbox', { name });
const type = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('searchbox', { name }), {
    target: { value },
  });

describe('MembershipMatrix', () => {
  it('saves a change at once, and says so', async () => {
    const { driver } = renderMatrix();
    const changeMembers = vi.spyOn(driver, 'changeMembers');
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    const alice = await cell('Alice Verdi, Newsroom');
    expect(alice).not.toBeChecked();
    fireEvent.click(alice);
    expect(alice).toHaveAttribute('aria-busy', 'true');
    // Not twice.
    fireEvent.click(alice);
    await screen.findByText('Alice Verdi added to Newsroom');
    expect(changeMembers.mock.calls).toEqual([['Newsroom', { alice: true }]]);
    // Each time, the users listed, and the site's Managers for Plone's admin.
    await waitFor(() => expect(searchUsers).toHaveBeenCalledTimes(4));
    expect(alice).toBeChecked();
    expect(alice).not.toHaveAttribute('aria-busy');
  });

  it('puts a failed change back, with the reason', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.changeMembers = () =>
      Promise.reject(Object.assign(new Error('No'), { status: 500 }));
    const { changeMembers } = createUsersGroupsMockDriver();
    const { notify } = renderMatrix(driver);
    const alice = await cell('Alice Verdi, Newsroom');
    fireEvent.click(alice);
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent("1 change wasn't saved");
    expect(notice).toHaveTextContent(
      "Alice Verdi couldn't be added to Newsroom",
    );
    expect(notify).not.toHaveBeenCalled();
    expect(alice).not.toBeChecked();
    expect(alice).toHaveAccessibleDescription(
      /Alice Verdi couldn't be added to Newsroom/,
    );

    driver.changeMembers = changeMembers;
    fireEvent.click(within(notice).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('sends the changes of a group one after the other', async () => {
    const driver = createUsersGroupsMockDriver();
    const { changeMembers } = driver;
    let running = 0;
    let most = 0;
    driver.changeMembers = async (id, changes) => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 20));
      await changeMembers(id, changes);
      running--;
    };
    renderMatrix(driver);
    const alice = await cell('Alice Verdi, Newsroom');
    const carlo = await cell('Carlo Neri, Newsroom');
    fireEvent.click(alice);
    fireEvent.click(carlo);
    await waitFor(() => {
      expect(alice).not.toHaveAttribute('aria-busy');
      expect(carlo).not.toHaveAttribute('aria-busy');
    });
    expect(most).toBe(1);
    expect(alice).toBeChecked();
    expect(carlo).toBeChecked();
  });

  it("doesn't change a membership through another group, and says why", async () => {
    const { driver } = renderMatrix();
    const changeMembers = vi.spyOn(driver, 'changeMembers');
    const bob = await cell('Bob Bianchi, Editors');
    expect(bob).toBeChecked();
    expect(bob).toHaveAttribute('aria-disabled', 'true');
    expect(bob).toHaveAccessibleDescription(/^Member through /);
    fireEvent.click(bob);
    expect(changeMembers).not.toHaveBeenCalled();
  });

  it('adds all the listed users after a confirmation', async () => {
    window.history.replaceState(null, '', '/x?search=al');
    const { driver } = renderMatrix();
    await cell('Alice Verdi, Newsroom');
    const changeMembers = vi.spyOn(driver, 'changeMembers');
    fireEvent.click(
      screen.getByRole('button', { name: 'Actions for Newsroom' }),
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Add all listed users…' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: /^Add \d+ users? to Newsroom\?$/,
    });
    expect(dialog).toHaveTextContent('They will get these roles: Contributor');
    expect(changeMembers).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^Add \d+ users?$/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(changeMembers).toHaveBeenCalledTimes(1);
    expect(changeMembers.mock.calls[0]).toEqual([
      'Newsroom',
      expect.objectContaining({ alice: true }),
    ]);
  });

  it('keeps the filters in the URL', async () => {
    window.history.replaceState({ key: 'app' }, '', '/x?search=anna&groups=ed');
    renderMatrix();
    await cell('Anna Rossi, Editors');
    expect(screen.queryByRole('checkbox', { name: /Alice/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Newsroom/ })).toBeNull();
    type('Search users', 'alice');
    await cell('Alice Verdi, Editors');
    expect(window.location.search).toBe('?search=alice&groups=ed');
    expect(window.history.state).toEqual({ key: 'app' });
  });

  it('shows the roles, read-only', async () => {
    window.history.replaceState(null, '', '/x?mode=roles');
    renderMatrix();
    const editor = await cell('Anna Rossi, Editor');
    expect(editor).toBeChecked();
    expect(editor).toHaveAttribute('aria-disabled', 'true');
    expect(editor).toHaveAccessibleDescription('Inherited from Editors');
    expect(await cell('Alice Verdi, Editor')).not.toBeChecked();
  });

  it.each(['manyUsers', 'manyGroups'] as const)(
    'lists nothing before a search with %s',
    async (setting) => {
      const driver = await withSettings({ [setting]: true });
      const searchUsers = vi.spyOn(driver, 'searchUsers');
      const listGroupGraph = vi.spyOn(driver, 'listGroupGraph');
      renderMatrix(driver);
      await screen.findByText('Search users or choose a group');
      expect(searchUsers).not.toHaveBeenCalled();
      if (setting === 'manyGroups') {
        expect(listGroupGraph).not.toHaveBeenCalled();
      }
      type('Search users', 'anna');
      await cell('Anna Rossi, Editors');
    },
  );

  it('searches the group to filter by, with many groups', async () => {
    const driver = await withSettings({ manyGroups: true });
    renderMatrix(driver);
    const filter = await screen.findByRole('combobox', { name: /Group/ });
    filter.focus();
    fireEvent.change(filter, { target: { value: 'edit' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Editors' }));
    await cell('Anna Rossi, Editors');
    expect(window.location.search).toBe('?group=Editors');
    expect(filter).toHaveValue('Editors');
  });

  it('offers to try again when the users cannot be loaded', async () => {
    const driver = createUsersGroupsMockDriver();
    const { searchUsers } = driver;
    driver.searchUsers = () => Promise.reject(new Error('Down'));
    renderMatrix(driver);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    driver.searchUsers = searchUsers;
    fireEvent.click(retry);
    await cell('Anna Rossi, Editors');
  });
});
