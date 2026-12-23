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
import { UsersGroupsPanel } from '../UsersGroupsPanel/UsersGroupsPanel';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 30_000 });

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

function renderPanel(driver = createUsersGroupsMockDriver()) {
  const notify = vi.fn<Notify>();
  render(
    <ControlPanelsProvider navigate={vi.fn()} notify={notify}>
      <UsersGroupsDriverProvider driver={driver}>
        <UsersGroupsPanel
          viewer={{ id: 'admin', roles: ['Manager'], groups: [] }}
          section="users"
        />
      </UsersGroupsDriverProvider>
    </ControlPanelsProvider>,
  );
  return { driver, notify };
}

const button = (name: string | RegExp) => screen.findByRole('button', { name });

async function chooseFile(text: string) {
  fireEvent.click(await button('Import users…'));
  await screen.findByText(/^Columns the file needs/);
  const input = document.querySelector('input[type="file"]');
  fireEvent.change(input as Element, {
    target: { files: [new File([text], 'new.csv', { type: 'text/csv' })] },
  });
}

describe('importing users', () => {
  it('shows what would be imported, imports it, and reports each row', async () => {
    const driver = createUsersGroupsMockDriver();
    const { importUsersCsv } = driver;
    // Someone else adds the user meanwhile.
    driver.importUsersCsv = async (file) => {
      await driver.createUser({
        username: 'late',
        email: 'late@x.org',
        sendPasswordReset: true,
        roles: [],
        groups: [],
      });
      return importUsersCsv!(file);
    };
    renderPanel(driver);
    await chooseFile(
      'username,email,fullname,groups\nzed,zed@x.org,Zed Zink,Editors\nanna,anna@x.org,Anna,\nlate,late@x.org,,\n',
    );

    await screen.findByText('To import: 2. Left out because of a problem: 1.');
    expect(document.activeElement).toHaveTextContent('Import users');
    expect(screen.getByRole('row', { name: /Anna/ })).toHaveTextContent(
      "Won't be importedThe site already has this user",
    );
    fireEvent.click(await button('Import: 2'));

    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Users created: 1. Not created: 1.');
    expect(dialog).toHaveTextContent(
      'Line 4, late: The username is already in use.',
    );
    expect((await driver.getUser('zed')).groups.map(({ id }) => id)).toContain(
      'Editors',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("can't import a file without the columns it needs", async () => {
    renderPanel();
    await chooseFile('name\nzed');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file has no column "username".',
    );
    expect(await button('Import: 0')).toBeDisabled();
  });

  it('keeps the rows when the import fails, and says why', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.importUsersCsv = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('Too many roles'), { status: 401 }),
      )
      .mockRejectedValueOnce(new Error('Failed to fetch'));
    renderPanel(driver);
    await chooseFile('username,email\nzed,zed@x.org');
    fireEvent.click(await button('Import: 1'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("The users couldn't be imported.");
    expect(alert).not.toHaveTextContent('Some may have been created');

    fireEvent.click(await button('Import: 1'));
    await screen.findByText(/Some may have been created/);
  });
});

describe('exporting users', () => {
  it('downloads the file', async () => {
    const createObjectURL = vi.fn((_: Blob) => 'blob:users');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    renderPanel();
    const exporter = await button('Export CSV');
    expect(exporter).toHaveAccessibleDescription(/at most 25 groups/);
    fireEvent.click(exporter);
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(createObjectURL.mock.calls[0][0].type).toMatch(/^text\/csv/);
  });

  it('says when it fails', async () => {
    const driver = createUsersGroupsMockDriver();
    driver.exportUsersCsv = () => Promise.reject(new Error('No'));
    const { notify } = renderPanel(driver);
    fireEvent.click(await button('Export CSV'));
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ title: "The users couldn't be exported." }),
      ),
    );
  });
});

it('offers neither on a backend without them', async () => {
  renderPanel(
    createUsersGroupsMockDriver({
      capabilities: { csvExport: false, csvImport: false },
    }),
  );
  await button('Add user');
  expect(screen.queryByRole('button', { name: /CSV|Import/ })).toBeNull();
});
