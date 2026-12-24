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
import type { UsersGroupsSection } from '../../paths';
import { UsersGroupsPanel } from '../UsersGroupsPanel/UsersGroupsPanel';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 30_000 });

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
  section: UsersGroupsSection,
  driver = createUsersGroupsMockDriver(),
) {
  const { searchUsers } = driver;
  driver.searchUsers = (query) => searchUsers({ ...query, limit: 12 });
  const notify = vi.fn<Notify>();
  render(
    <ControlPanelsProvider navigate={vi.fn()} notify={notify}>
      <UsersGroupsDriverProvider driver={driver}>
        <UsersGroupsPanel
          viewer={{ id: 'admin', roles: ['Manager'], groups: [] }}
          section={section}
        />
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>,
  );
  return { driver, notify };
}

const select = async (...names: string[]) => {
  for (const name of names) {
    const row = await screen.findByRole('row', { name: new RegExp(name) });
    fireEvent.click(within(row).getByRole('checkbox'));
  }
};
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
/** The question names who and what, once both are chosen. */
const confirm = async (title: string, name: string, role = 'dialog') => {
  const dialog = await screen.findByRole(role, { name: title });
  const button = within(dialog).getByRole('button', { name });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole(role)).toBeNull());
};
const pressMore = async (name: string) => {
  press('More…');
  fireEvent.click(await screen.findByRole('menuitem', { name }));
};
const choose = async (label: RegExp, option: string) => {
  fireEvent.click(await screen.findByRole('button', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

describe('bulk changes of users', () => {
  it('assigns a role, and leaves out who has it', async () => {
    const { driver, notify } = renderPanel('users');
    const setUsersRoles = vi.spyOn(driver, 'setUsersRoles');
    await select('Alice Verdi', 'Anna Rossi');
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    press('Assign role…');
    await choose(/Role/, 'Reviewer');
    await screen.findByText('Nothing to change.');
    await confirm('Assign Reviewer to 1 user?', 'Assign to 1 user');
    expect(setUsersRoles).toHaveBeenCalledWith(['alice'], { Reviewer: true });
    // The notice says it, so there's no toast.
    expect(notify).not.toHaveBeenCalled();
    expect(
      screen.getByText('1 updated, 1 skipped, 0 failed'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Retry failed/ })).toBeNull();
    expect(screen.queryByText(/ selected$/)).toBeNull();
    const row = screen.getByRole('row', { name: /Anna Rossi/ });
    expect(within(row).getByText('Skipped')).toBeInTheDocument();
    press('Dismiss');
    expect(within(row).queryByText('Skipped')).toBeNull();
  });

  it('retries only the ones that failed, and keeps them selected', async () => {
    const driver = createUsersGroupsMockDriver();
    const { setUsersRoles } = driver;
    const calls: string[][] = [];
    driver.setUsersRoles = async (ids, roles) => {
      calls.push(ids);
      if (calls.length > 1) return setUsersRoles(ids, roles);
      return {
        ...(await setUsersRoles(ids.slice(1), roles)),
        failed: [{ id: ids[0], status: 500, details: 'Broken' }],
      };
    };
    renderPanel('users', driver);
    await select('Alice Verdi', 'Carlo Neri');
    press('Assign role…');
    await choose(/Role/, 'Reviewer');
    await confirm('Assign Reviewer to 2 users?', 'Assign to 2 users');
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('1 updated, 0 skipped, 1 failed');
    expect(notice).toHaveTextContent('Alice Verdi');
    expect(notice).not.toHaveTextContent('Carlo Neri');
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(screen.getByText('Not updated')).toBeInTheDocument();
    press('Retry failed (1)');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(calls).toEqual([['alice', 'carlo'], ['alice']]);
  });

  it('adds to a group in one change', async () => {
    const { driver, notify } = renderPanel('users');
    const changeMembers = vi.spyOn(driver, 'changeMembers');
    await select('Alice Verdi', 'Carlo Neri');
    press('Add to group…');
    const group = await screen.findByRole('combobox', { name: /Group/ });
    group.focus();
    fireEvent.change(group, { target: { value: 'reviewers' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Reviewers' }));
    await confirm('Add 2 users to Reviewers?', 'Add 2 users');
    expect(changeMembers).toHaveBeenCalledWith('Reviewers', {
      alice: true,
      carlo: true,
    });
    expect(notify).toHaveBeenCalledWith({
      title: '2 users added to Reviewers',
      variant: 'success',
    });
  });

  it('deletes users with their local roles, but not their folders', async () => {
    const { driver } = renderPanel('users');
    await select('Alice Verdi', 'Carlo Neri');
    await pressMore('Delete users…');
    await confirm('Delete 2 users?', 'Delete 2 users', 'alertdialog');
    expect(
      (driver as ReturnType<typeof createUsersGroupsMockDriver>)
        .deleteUsersCalls,
    ).toEqual([
      {
        ids: ['alice', 'carlo'],
        deleteLocalRoles: true,
        deleteMemberAreas: false,
      },
    ]);
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /Alice Verdi/ })).toBeNull(),
    );
  });

  it('forgets who a search hides', async () => {
    renderPanel('users');
    await select('Alice Verdi', 'Anna Rossi');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'anna' },
    });
    await screen.findByText('1 selected');
  });

  it('offers no password reset when the backend cannot', async () => {
    renderPanel(
      'users',
      createUsersGroupsMockDriver({ capabilities: { passwordReset: false } }),
    );
    await select('Alice Verdi');
    press('More…');
    await screen.findByRole('menuitem', { name: 'Delete users…' });
    expect(
      screen.queryByRole('menuitem', { name: /^Send password reset/ }),
    ).toBeNull();
  });
});

describe('bulk changes of groups', () => {
  it('deletes the selected groups, never the logged-in users', async () => {
    const { driver } = renderPanel('groups');
    const deleteGroups = vi.spyOn(driver, 'deleteGroups');
    await screen.findByRole('row', { name: /Newsroom/ });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select All' }));
    fireEvent.click(
      within(screen.getByRole('row', { name: /Editors/ })).getByRole(
        'checkbox',
      ),
    );
    press('Delete groups…');
    const question = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(question).getByRole('button', { name: /^Delete \d+ groups$/ }),
    );
    await waitFor(() => expect(deleteGroups).toHaveBeenCalled());
    const [ids] = deleteGroups.mock.calls[0];
    expect(ids).toContain('Newsroom');
    expect(ids).not.toContain('Editors');
    expect(ids).not.toContain('AuthenticatedUsers');
  });
});
