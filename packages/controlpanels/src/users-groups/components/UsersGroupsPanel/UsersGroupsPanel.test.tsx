import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ControlPanelsProvider } from '../../../provider/ControlPanelsProvider';
import {
  UsersGroupsDriverProvider,
  type UsersGroupsDriver,
} from '../../driver';
import { createUsersGroupsMockDriver } from '../../mock/createMockDriver';
import { settings } from '../../mock/fixtures/settings';
import type { PrincipalPage, UserSummary, Viewer } from '../../types';
import { UsersGroupsPanel } from './UsersGroupsPanel';

// The searches wait for 300 ms, and a busy machine renders the table slowly.
configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 20_000 });

const MANAGER: Viewer = { id: 'admin', roles: ['Manager'], groups: [] };

function renderPanel(
  driver: UsersGroupsDriver = createUsersGroupsMockDriver(),
  viewer = MANAGER,
) {
  render(
    <ControlPanelsProvider navigate={vi.fn()}>
      <UsersGroupsDriverProvider driver={driver}>
        <UsersGroupsPanel viewer={viewer} basePath="/base/" />
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>,
  );
}

/** 30 people, and after them, by name, some Managers. */
const driverWithManagersLast = (
  managers: number,
  changes: Partial<typeof settings> = {},
) => {
  const people = (name: string, count: number, role: string) =>
    Array.from({ length: count }, (_, i) => ({
      id: `${name.toLowerCase()}${i + 10}`,
      username: `${name.toLowerCase()}${i + 10}`,
      fullname: `${name} ${i + 10}`,
      email: `${name.toLowerCase()}${i + 10}@example.com`,
      roles: [role],
    }));
  return createUsersGroupsMockDriver({
    data: {
      users: [
        ...people('Person', 30, 'Member'),
        ...people('Zoe', managers, 'Manager'),
      ],
      settings: { ...settings, ...changes },
    },
  });
};

const names = () =>
  screen.queryAllByRole('rowheader').map((cell) => cell.textContent);
// By text: queries by role and name are slow on a table of 25 rows.
const row = async (name: string) =>
  (await screen.findByText(name)).closest('[role="row"]') as HTMLElement;
const searchFor = (value: string) =>
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
const choose = async (label: string, option: string) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

describe('UsersGroupsPanel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has its sections at their URLs, and a link to the settings', async () => {
    renderPanel();
    expect(screen.getByRole('tab', { name: 'Users' })).toHaveAttribute(
      'href',
      '/base/users',
    );
    expect(
      screen.getByRole('link', { name: 'Change the settings' }),
    ).toHaveAttribute('href', '/controlpanel/usergroup');
    await row('Anna Rossi');
  });

  it('asks nothing of the driver for a viewer without access', () => {
    const driver = createUsersGroupsMockDriver();
    const calls = [
      vi.spyOn(driver, 'getSettings'),
      vi.spyOn(driver, 'searchUsers'),
    ];
    renderPanel(driver, { id: 'alice', roles: ['Editor'], groups: [] });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You need the Manager or Site Administrator role.',
    );
    calls.forEach((call) => expect(call).not.toHaveBeenCalled());
  });

  it('tells direct roles from inherited ones, with their group', async () => {
    renderPanel();
    const anna = within(await row('Anna Rossi'));
    expect(anna.getByText('Reviewer')).toHaveAttribute(
      'data-role-source',
      'direct',
    );
    expect(
      anna.getByRole('button', { name: 'Editor. Inherited from Editors' }),
    ).toBeInTheDocument();
  });

  it('shows the first groups and counts the rest', async () => {
    renderPanel();
    await row('Anna Rossi');
    searchFor('paolo');
    expect(await row('Paolo Ferrari')).toHaveTextContent('+24');
  });

  it('shows only the answer of the last search', async () => {
    const driver = createUsersGroupsMockDriver();
    const answers = new Map<
      string,
      (page: PrincipalPage<UserSummary>) => void
    >();
    const real = driver.searchUsers;
    driver.searchUsers = vi.fn((query) =>
      query.search
        ? new Promise<PrincipalPage<UserSummary>>((resolve) =>
            answers.set(query.search!, resolve),
          )
        : real(query),
    );
    renderPanel(driver);
    await row('Anna Rossi');
    searchFor('an');
    await waitFor(() => expect(answers.has('an')).toBe(true));
    searchFor('anna');
    await waitFor(() => expect(answers.has('anna')).toBe(true));
    const [anna, all] = await Promise.all([
      real({ search: 'anna' }),
      real({ search: 'an' }),
    ]);
    await act(async () => answers.get('anna')!(anna));
    await act(async () => answers.get('an')!(all));
    expect(names()).toHaveLength(1);
  });

  it('filters by role among every user, not only the ones it had loaded', async () => {
    const driver = driverWithManagersLast(30);
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    renderPanel(driver);
    await row('Person 10');
    expect(names()).toHaveLength(25);
    await choose('Role', 'Manager');
    await row('Zoe 10');
    expect(names()).toHaveLength(25);
    expect(screen.getByText('Showing 25 of 30 users.')).toBeInTheDocument();
    const requests = searchUsers.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(names()).toHaveLength(30));
    expect(screen.getByText('30 users')).toBeInTheDocument();
    expect(searchUsers).toHaveBeenCalledTimes(requests);
  });

  it('says how many users it checked for a role, with many users', async () => {
    const driver = driverWithManagersLast(1, { manyUsers: true });
    renderPanel(driver);
    await screen.findByText('Search to list users');
    searchFor('example.com');
    await row('Person 10');
    await choose('Role', 'Manager');
    expect(
      await screen.findByText(
        /^None of the first 25 users match these filters: Manager\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Only the first 25 users were checked for this role/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await row('Zoe 10');
    expect(names()).toHaveLength(1);
  });

  it('filters by group in the backend and by role in the list', async () => {
    const driver = createUsersGroupsMockDriver();
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    renderPanel(driver);
    await row('Anna Rossi');
    await choose('Group', 'Editors');
    await waitFor(() => expect(names()).toHaveLength(3));
    expect(searchUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ groups: ['Editors'] }),
    );
    await choose('Role', 'Reviewer');
    await waitFor(() => expect(names()).toHaveLength(1));
    expect(searchUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ groups: ['Editors'] }),
    );
  });

  it('sorts by a column', async () => {
    renderPanel();
    await row('Anna Rossi');
    const before = names();
    fireEvent.click(screen.getByRole('columnheader', { name: /^Name/ }));
    expect(names()).toEqual([...before].reverse());
  });

  it('loads more users, and starts over for another search', async () => {
    const driver = createUsersGroupsMockDriver();
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    renderPanel(driver);
    await row('Anna Rossi');
    expect(names()).toHaveLength(25);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(names().length).toBeGreaterThan(25));
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    searchFor('rossi');
    await waitFor(() => expect(names()).toHaveLength(2));
    expect(searchUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'rossi', limit: 25 }),
    );
  });

  it('lists nothing before a search with many users', async () => {
    const driver = createUsersGroupsMockDriver({
      data: { settings: { ...settings, manyUsers: true } },
    });
    const searchUsers = vi.spyOn(driver, 'searchUsers');
    renderPanel(driver);
    expect(await screen.findByText('Search to list users')).toBeInTheDocument();
    expect(searchUsers).not.toHaveBeenCalled();
    searchFor('anna');
    await row('Anna Rossi');
    expect(screen.queryByText('Search to list users')).toBeNull();
  });

  it('shows roles without a source, and no group filter, with many groups', async () => {
    const driver = createUsersGroupsMockDriver({
      data: { settings: { ...settings, manyGroups: true } },
    });
    const searchGroups = vi.spyOn(driver, 'searchGroups');
    renderPanel(driver);
    const anna = within(await row('Anna Rossi'));
    expect(anna.getByText('Editor')).toHaveAttribute(
      'data-role-source',
      'unknown',
    );
    expect(screen.getByText(/This site has many groups/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Any group/ })).toBeNull();
    expect(searchGroups).not.toHaveBeenCalled();
  });

  it('clears a search without results', async () => {
    renderPanel();
    await row('Anna Rossi');
    searchFor('nobody at all');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Clear search' }),
    );
    await row('Anna Rossi');
  });

  it('retries after an error', async () => {
    const driver = createUsersGroupsMockDriver();
    vi.spyOn(driver, 'searchUsers').mockRejectedValueOnce(new Error('No'));
    renderPanel(driver);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "The users couldn't be loaded.",
    );
    expect(names()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await row('Anna Rossi');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('writes the source of the roles out on a small screen', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderPanel();
    const list = await screen.findByRole('list', { name: 'Users' });
    const card = within(list).getByText('Anna Rossi').closest('li');
    expect(card).toHaveTextContent('Editor (Inherited from Editors)');
    expect(screen.queryByRole('grid')).toBeNull();
  });
});
