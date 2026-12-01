import { expect, describe, it, vi, afterEach, beforeAll } from 'vitest';
import { loader, action } from './controlpanelUndo';
import { RouterContextProvider } from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';

vi.mock('@plone/react-router', () => ({
  requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
}));

const apiPath = 'http://example.com/Plone';

// Shaped like plone.restapi's `@transactions`, newest first.
const transactions = [
  {
    id: 'QUFB 2026-12-01T12:10:25 /Plone/PATCH_application_json_@transactions Undo /Plone/news/PATCH_application_json_',
    description:
      '/Plone/PATCH_application_json_@transactions\nUndo /Plone/news/PATCH_application_json_',
    username: '/Plone/acl_users admin',
    time: '2026-12-01T12:10:25',
    size: 512,
  },
  {
    id: 'QkJC 2026-12-01T11:00:00 /Plone/news/PATCH_application_json_',
    description: '/Plone/news/PATCH_application_json_',
    username: '/Plone/acl_users editor',
    time: '2026-12-01T11:00:00',
    size: 1024,
  },
  {
    id: 'Q0ND 2026-11-30T09:00:00 /Plone/POST_application_json_@login',
    description: '/Plone/POST_application_json_@login',
    username: '/Plone/acl_users admin',
    time: '2026-11-30T09:00:00',
    size: 300,
  },
  {
    id: 'RERE 2026-03-03T10:48:08',
    description: '',
    username: '',
    time: '2026-03-03T10:48:08',
    size: 100,
  },
  {
    id: 'RUVF 2026-03-03T10:48:07 Created initial user',
    description: 'Created initial user',
    username: '',
    time: '2026-03-03T10:48:07',
    size: 200,
  },
];

function makeClient(overrides: Record<string, unknown> = {}) {
  return {
    config: { apiPath, token: 'fake-token' },
    getTransactions: vi.fn().mockResolvedValue({ data: transactions }),
    ...overrides,
  } as any;
}

function makeContext(client: any) {
  const context = new RouterContextProvider();
  context.set(ploneClientContext, client);
  return context;
}

const url = 'http://example.com/@@controlpanel/undo';

const runAction = (client: any, ids: string[]) => {
  const body = new URLSearchParams(ids.map((id) => ['transaction_id', id]));
  const request = new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return action({
    request,
    params: {},
    context: makeContext(client),
    unstable_pattern: '/@@controlpanel/undo',
    unstable_url: new URL(request.url),
  } as any);
};

describe('Undo control panel route', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads the transactions from @transactions', async () => {
    const client = makeClient();
    const request = new Request(url);
    const result = await loader({
      request,
      params: {},
      context: makeContext(client),
      unstable_pattern: '/@@controlpanel/undo',
      unstable_url: new URL(request.url),
    } as any);

    expect(client.getTransactions).toHaveBeenCalledOnce();
    expect(result.transactions).toEqual(transactions);
  });

  it('reverts the selected transactions', async () => {
    const revertTransactions = vi.fn().mockResolvedValue({
      data: { message: 'Transactions have been reverted successfully.' },
    });
    const ids = [transactions[1].id, transactions[2].id];
    const result = await runAction(makeClient({ revertTransactions }), ids);

    expect(revertTransactions).toHaveBeenCalledWith({
      data: { transaction_ids: ids },
    });
    expect(result).toEqual({ ok: true, count: 2 });
  });

  it('does not call the backend without a selection', async () => {
    const revertTransactions = vi.fn();
    const result = await runAction(makeClient({ revertTransactions }), []);

    expect(revertTransactions).not.toHaveBeenCalled();
    expect(result).toMatchObject({ ok: false });
  });

  it('returns the message of the backend when the undo fails', async () => {
    const revertTransactions = vi.fn().mockRejectedValue({
      status: 400,
      data: { message: 'Failed in undoing transactions' },
    });
    const result = await runAction(makeClient({ revertTransactions }), [
      transactions[1].id,
    ]);

    expect(result).toEqual({
      ok: false,
      error: 'Failed in undoing transactions',
    });
  });
});

describe('UndoControlPanel component', () => {
  beforeAll(() => {
    // The confirmation's `ModalSheet` asks for the screen size.
    window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    }));
  });

  // An open dialog hides whatever is added to the page afterwards, so each
  // test unmounts its panel.
  let unmount: (() => void) | undefined;

  afterEach(() => {
    unmount?.();
    unmount = undefined;
    vi.resetModules();
  });

  const submit = vi.fn();

  const renderPanel = async (
    fetcherData?: unknown,
    data: { transactions: typeof transactions } = { transactions },
  ) => {
    submit.mockClear();
    vi.resetModules();
    document.body.innerHTML = '';

    vi.doMock('@plone/react-router', () => ({
      requireAuthCookie: vi.fn().mockResolvedValue('fake-token'),
    }));
    vi.doMock('@plone/layout/components/Pluggable', () => ({
      Plug: ({ children }: { children: any }) => <>{children}</>,
    }));
    vi.doMock('@plone/icons/svg/arrow-left.svg?react', () => ({
      default: (props: any) => <svg {...props} />,
    }));
    vi.doMock('react-router', async (importOriginal) => {
      const actual = (await importOriginal()) as any;
      return {
        ...actual,
        useLoaderData: () => data,
        useFetcher: () => ({ state: 'idle', data: fetcherData, submit }),
      };
    });

    const testingLibrary = await import('@testing-library/react');
    const { default: UndoControlPanel } = await import('./controlpanelUndo');

    const result = testingLibrary.render(<UndoControlPanel />);
    unmount = result.unmount;
    return { ...testingLibrary, ...result };
  };

  // The first checkbox selects all the rows; the next ones, each row.
  const rowCheckbox = (screen: any, index: number) =>
    screen.getAllByRole('checkbox')[index + 1];

  it('shows the note, or the path when there is none', async () => {
    const { screen } = await renderPanel();

    // An undo: its note, and the path it was made on below.
    expect(screen.getAllByText('cmsui.undo.undoBadge')).toHaveLength(1);
    expect(
      screen.getByText('Undo /Plone/news/PATCH_application_json_'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('/Plone/PATCH_application_json_@transactions'),
    ).toBeInTheDocument();
    // Requests without a note.
    expect(
      screen.getByText('/Plone/news/PATCH_application_json_'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('/Plone/POST_application_json_@login'),
    ).toBeInTheDocument();
    // Zope's own transactions, with a note or without.
    expect(screen.getByText('Created initial user')).toBeInTheDocument();
    expect(screen.getByText('cmsui.undo.noDescription')).toBeInTheDocument();
  });

  it('shows the user id, or Zope for its own transactions', async () => {
    const { screen } = await renderPanel();

    expect(screen.getAllByText('admin')).toHaveLength(2);
    expect(screen.getByText('editor')).toBeInTheDocument();
    expect(screen.getAllByText('Zope')).toHaveLength(2);
  });

  it('filters the transactions by user or path', async () => {
    const { screen, fireEvent } = await renderPanel();

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '@login' },
    });

    expect(
      screen.getByText('/Plone/POST_application_json_@login'),
    ).toBeInTheDocument();
    expect(screen.queryByText('editor')).not.toBeInTheDocument();
  });

  it('asks before undoing the selected transactions', async () => {
    const { screen, fireEvent, within } = await renderPanel();
    const undo = screen.getByRole('button', { name: 'cmsui.undo.run' });

    expect(undo).toBeDisabled();

    fireEvent.click(rowCheckbox(screen, 1));
    fireEvent.click(undo);
    expect(submit).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).queryByText('cmsui.undo.confirmSystem'),
    ).not.toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'cmsui.undo.run' }),
    );

    expect(submit).toHaveBeenCalledOnce();
    const [params, options] = submit.mock.calls[0];
    expect(params.getAll('transaction_id')).toEqual([transactions[1].id]);
    expect(options).toEqual({ method: 'post' });
  });

  it("warns before undoing Zope's own transactions", async () => {
    const { screen, fireEvent, within } = await renderPanel();

    fireEvent.click(rowCheckbox(screen, 4));
    fireEvent.click(screen.getByRole('button', { name: 'cmsui.undo.run' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('cmsui.undo.confirmSystem'),
    ).toBeInTheDocument();
  });

  it('does not undo when the confirmation is cancelled', async () => {
    const { screen, fireEvent, within } = await renderPanel();

    fireEvent.click(rowCheckbox(screen, 1));
    fireEvent.click(screen.getByRole('button', { name: 'cmsui.undo.run' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'cmsui.undo.cancel' }),
    );

    expect(submit).not.toHaveBeenCalled();
  });

  it('shows the error of a failed undo', async () => {
    const { screen } = await renderPanel({ ok: false, error: 'boom' });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('cmsui.undo.error');
    expect(alert).toHaveTextContent('boom');
  });

  it('shows the empty message when there are no transactions', async () => {
    const { screen } = await renderPanel(undefined, { transactions: [] });

    expect(screen.getByText('cmsui.undo.empty')).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });
});
