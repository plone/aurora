import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ControlPanelsProvider } from '../../../provider/ControlPanelsProvider';
import { UndoDriverProvider, type UndoDriver } from '../../driver';
import { createMockUndoDriver } from '../../mock/createMockUndoDriver';
import type { Transaction } from '../../types';
import {
  UndoControlPanel,
  type UndoControlPanelProps,
} from './UndoControlPanel';

// Newest first: an undo, two requests, and Zope's own transactions.
const TRANSACTIONS: Transaction[] = [
  {
    id: 'QUFB 2026-12-01T12:10:25',
    path: '/Plone/PATCH_application_json_@transactions',
    note: 'Undo /Plone/news/PATCH_application_json_',
    user: 'admin',
    time: '2026-12-01T12:10:25',
    isUndo: true,
  },
  {
    id: 'QkJC 2026-12-01T11:00:00 /Plone/news/PATCH_application_json_',
    path: '/Plone/news/PATCH_application_json_',
    note: '',
    user: 'editor',
    time: '2026-12-01T11:00:00',
    isUndo: false,
  },
  {
    id: 'Q0ND 2026-11-30T09:00:00 /Plone/POST_application_json_@login',
    path: '/Plone/POST_application_json_@login',
    note: '',
    user: 'admin',
    time: '2026-11-30T09:00:00',
    isUndo: false,
  },
  {
    id: 'RERE 2026-03-03T10:48:08',
    path: '',
    note: '',
    user: null,
    time: '2026-03-03T10:48:08',
    isUndo: false,
  },
  {
    id: 'RUVF 2026-03-03T10:48:07 initial database creation',
    path: '',
    note: 'initial database creation',
    user: null,
    time: '2026-03-03T10:48:07',
    isUndo: false,
  },
];

function renderPanel(
  driver: UndoDriver = createMockUndoDriver({ transactions: TRANSACTIONS }),
  props: UndoControlPanelProps = {},
) {
  const notify = vi.fn();
  const result = render(
    <ControlPanelsProvider notify={notify}>
      <UndoDriverProvider driver={driver}>
        <UndoControlPanel {...props} />
      </UndoDriverProvider>
    </ControlPanelsProvider>,
  );
  return { ...result, driver, notify };
}

const loaded = () =>
  screen.findByRole('rowheader', {
    name: '/Plone/news/PATCH_application_json_',
  });
// The first checkbox selects all the rows; the next ones, each row.
const rowCheckbox = (index: number) =>
  screen.getAllByRole('checkbox')[index + 1];
const undoButton = () => screen.getByRole('button', { name: 'Undo selected' });

describe('UndoControlPanel', () => {
  // The confirmation is a bottom sheet on narrow screens; jsdom has none.
  beforeAll(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  // An open dialog hides whatever is added to the page afterwards.
  let unmount: (() => void) | undefined;
  afterEach(() => {
    unmount?.();
    unmount = undefined;
  });
  const setup = (driver?: UndoDriver, props?: UndoControlPanelProps) => {
    const result = renderPanel(driver, props);
    unmount = result.unmount;
    return result;
  };

  it('shows the note with its path, or the path, or that there is none', async () => {
    setup();
    await loaded();
    // An undo: its badge and note, and the path it was made on below.
    expect(within(screen.getByRole('grid')).getAllByText('Undo')).toHaveLength(
      1,
    );
    expect(
      screen.getByText('Undo /Plone/news/PATCH_application_json_'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('/Plone/PATCH_application_json_@transactions'),
    ).toBeInTheDocument();
    // Requests without a note.
    expect(
      screen.getByText('/Plone/POST_application_json_@login'),
    ).toBeInTheDocument();
    // Zope's own transactions, with a note or without.
    expect(screen.getByText('initial database creation')).toBeInTheDocument();
    expect(screen.getByText('No description')).toBeInTheDocument();
  });

  it('shows the user id, or Zope for its own transactions', async () => {
    setup();
    await loaded();
    expect(screen.getAllByText('admin')).toHaveLength(2);
    expect(screen.getByText('editor')).toBeInTheDocument();
    expect(screen.getAllByText('Zope')).toHaveLength(2);
  });

  it('filters the transactions by user or path', async () => {
    setup();
    await loaded();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '@login' },
    });
    expect(
      screen.getByText('/Plone/POST_application_json_@login'),
    ).toBeInTheDocument();
    expect(screen.queryByText('editor')).not.toBeInTheDocument();
    expect(screen.getByText('1–1 of 1')).toBeInTheDocument();
  });

  it('clears the filters from the empty list', async () => {
    setup();
    await loaded();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'nothing like this' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await loaded()).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('shows a page at a time, and only undoes what it shows', async () => {
    setup(undefined, { pageSize: 2 });
    await loaded();
    expect(screen.getByText('1–2 of 5')).toBeInTheDocument();
    fireEvent.click(rowCheckbox(1));
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(screen.getByText('5–5 of 5')).toBeInTheDocument();
    expect(screen.queryByText('1 selected')).not.toBeInTheDocument();
  });

  it('links to the site setup, when it knows where it is', async () => {
    setup(undefined, { siteSetupHref: '/@@controlpanel' });
    await loaded();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Undo');
    expect(screen.getByRole('link', { name: 'Site setup' })).toHaveAttribute(
      'href',
      '/@@controlpanel',
    );
  });

  it('asks, undoes the selected transactions, and lists the undo', async () => {
    const { driver, notify } = setup(
      createMockUndoDriver({ transactions: TRANSACTIONS, user: 'reviewer' }),
    );
    const undoTransactions = vi.spyOn(driver, 'undoTransactions');
    await loaded();
    expect(screen.queryByRole('button', { name: 'Undo selected' })).toBeNull();
    fireEvent.click(rowCheckbox(1));
    fireEvent.click(undoButton());
    expect(undoTransactions).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Undo this transaction?' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/made by Zope/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: 'Transaction undone',
        variant: 'success',
      }),
    );
    expect(undoTransactions).toHaveBeenCalledWith([TRANSACTIONS[1].id]);
    // The undo is the newest transaction now, and the undone one stays.
    await waitFor(() =>
      expect(screen.getAllByRole('row')).toHaveLength(TRANSACTIONS.length + 2),
    );
    const [, newest] = screen.getAllByRole('row');
    expect(within(newest).getByText('reviewer')).toBeInTheDocument();
    expect(newest).toHaveTextContent(
      'Undo /Plone/news/PATCH_application_json_',
    );
    expect(await loaded()).toBeInTheDocument();
    expect(
      screen.getByText('Select transactions to undo them.'),
    ).toBeInTheDocument();
  });

  it("warns before undoing Zope's own transactions", async () => {
    setup();
    await loaded();
    fireEvent.click(rowCheckbox(3));
    fireEvent.click(rowCheckbox(4));
    fireEvent.click(undoButton());
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Undo 2 transactions?' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/made by Zope/)).toBeInTheDocument();
  });

  it('does not undo when the confirmation is cancelled', async () => {
    const { driver } = setup();
    const undoTransactions = vi.spyOn(driver, 'undoTransactions');
    await loaded();
    fireEvent.click(rowCheckbox(1));
    fireEvent.click(undoButton());
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(undoTransactions).not.toHaveBeenCalled();
  });

  it('tells why an undo failed, and keeps the selection', async () => {
    const driver = createMockUndoDriver({ transactions: TRANSACTIONS });
    driver.undoTransactions = () =>
      Promise.reject(new Error('Failed in undoing transactions'));
    const { notify } = setup(driver);
    await loaded();
    fireEvent.click(rowCheckbox(1));
    fireEvent.click(undoButton());
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith({
        title: "The transactions couldn't be undone",
        description: 'Failed in undoing transactions',
        variant: 'error',
      }),
    );
    expect(screen.getByText('1 selected')).toBeInTheDocument();
  });

  it('says when there are no transactions', async () => {
    setup(createMockUndoDriver({ transactions: [] }));
    expect(
      await screen.findByText('No transactions found.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo selected' })).toBeNull();
  });

  it('offers to try again when the transactions cannot be loaded', async () => {
    const driver = createMockUndoDriver({ transactions: TRANSACTIONS });
    const listTransactions = vi
      .spyOn(driver, 'listTransactions')
      .mockRejectedValueOnce(new Error('Unauthorized'));
    setup(driver);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("The transactions couldn't be loaded.");
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await loaded()).toBeInTheDocument();
    expect(listTransactions).toHaveBeenCalledTimes(2);
  });
});
