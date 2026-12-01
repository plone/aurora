import { useEffect, useMemo, useState } from 'react';
import {
  RouterContextProvider,
  useFetcher,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Selection } from 'react-aria-components';
import type { CalendarDate } from '@internationalized/date';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import {
  Button,
  Cell,
  Column,
  Container,
  DatePicker,
  Heading,
  Link,
  ModalSheet,
  Pagination,
  Row,
  SearchField,
  Table,
  TableBody,
  TableHeader,
} from '@plone/quanta';
import { Plug } from '@plone/layout/components/Pluggable';
import type { GetTransactionsResponse } from '@plone/types';
import Back from '@plone/icons/svg/arrow-left.svg?react';

type Transaction = GetTransactionsResponse[number];

const PAGE_SIZE = 20;

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const cli = context.get(ploneClientContext);
  const { data } = await cli.getTransactions();

  return { transactions: data };
}

export type UndoActionResult =
  { ok: true; count: number } | { ok: false; error: string };

// @plone/client rejects with the response's `{ status, data }`, not an Error.
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  const { status, data } = (error ?? {}) as {
    status?: number | string;
    data?: { message?: string; error?: { message?: string } };
  };
  return (
    data?.error?.message ??
    data?.message ??
    (status ? `HTTP ${status}` : String(error))
  );
}

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>): Promise<UndoActionResult> {
  await requireAuthCookie(request);

  const cli = context.get(ploneClientContext);
  const formData = await request.formData();
  const ids = formData.getAll('transaction_id').map(String).filter(Boolean);

  if (ids.length === 0) {
    return { ok: false, error: 'No transactions selected.' };
  }

  try {
    await cli.revertTransactions({ data: { transaction_ids: ids } });
    return { ok: true, count: ids.length };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

// The description starts with the path the transaction was made on, when
// there is one, then the note. Zope records the user as
// "<user folder path> <user id>", and no user for its own transactions.
function describe(transaction: Transaction) {
  const [first = '', ...rest] = transaction.description.trim().split(/\s+/);
  const path = first.startsWith('/') ? first : '';
  const note = (path ? rest : [first, ...rest]).join(' ');
  const userId = transaction.username.trim().split(/\s+/).pop() ?? '';

  return {
    title: note || path,
    detail: note ? path : '',
    isUndo: /^Undo\b/.test(note),
    isSystem: !userId,
    user: userId || 'Zope',
  };
}

// The backend sends the server's local time without an offset: formatting it
// as UTC shows it unchanged, and the same on the server and in the browser.
function formatTime(time: string, locale: string) {
  const date = new Date(`${time}Z`);
  if (Number.isNaN(date.getTime())) return time;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'UTC',
  }).format(date);
}

/** Asks before the selected transactions are undone. */
function UndoDialog({
  count,
  includesSystem,
  isOpen,
  onConfirm,
  onCancel,
}: {
  count: number;
  includesSystem: boolean;
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      className="[--modal-max-width:440px]"
    >
      <Heading slot="title" className="mb-2 text-xl font-bold">
        {t('cmsui.undo.confirmTitle', { count })}
      </Heading>
      <p className="text-sm text-quanta-iron">
        {t('cmsui.undo.confirmDescription')}
      </p>
      {includesSystem && (
        <p
          className={`
            mt-3 rounded-lg border border-quanta-flamingo bg-quanta-ballet px-3 py-2 text-[13px]
            leading-[18px] text-quanta-wine
          `}
        >
          {t('cmsui.undo.confirmSystem')}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t('cmsui.undo.cancel')}
        </Button>
        <Button variant="destructive" accent onPress={onConfirm}>
          {t('cmsui.undo.run')}
        </Button>
      </div>
    </ModalSheet>
  );
}

export default function UndoControlPanel() {
  const { transactions } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<UndoActionResult>();
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [day, setDay] = useState<CalendarDate | null>(null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Selection>(new Set());
  const [confirming, setConfirming] = useState(false);

  const rows = useMemo(
    () =>
      transactions.map((transaction) => ({
        ...transaction,
        ...describe(transaction),
      })),
    [transactions],
  );

  const search = query.trim().toLocaleLowerCase();
  const date = day?.toString();
  const shown = rows.filter(
    (row) =>
      (!date || row.time.startsWith(date)) &&
      `${row.user} ${row.description}`.toLocaleLowerCase().includes(search),
  );
  const totalPages = Math.ceil(shown.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const pageRows = shown.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE,
  );
  const selectedRows = pageRows.filter(
    (row) => selected === 'all' || selected.has(row.id),
  );

  const running = fetcher.state !== 'idle';
  const result = fetcher.data;

  // Only the rows on screen can be selected, so the undo acts on what is shown.
  const showPage = (next: number) => {
    setPage(next);
    setSelected(new Set());
  };

  const undo = () => {
    setConfirming(false);
    fetcher.submit(
      new URLSearchParams(
        selectedRows.map((row) => ['transaction_id', row.id]),
      ),
      { method: 'post' },
    );
  };

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) setSelected(new Set());
  }, [fetcher.state, fetcher.data]);

  return (
    <main className="route-undo">
      <Plug pluggable="toolbar-top" id="button-back">
        <Link aria-label="back" href="/@@controlpanel">
          <Back />
        </Link>
      </Plug>
      <Container
        width="default"
        className={`
          route-controlpanel px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <header className="mb-8 flex flex-col gap-1">
          <Link
            href="/@@controlpanel"
            className={`
              self-start text-[13px] font-medium text-quanta-sapphire no-underline
              hover:text-quanta-royal
            `}
          >
            {t('cmsui.siteSetup')}
          </Link>
          <h1
            className={`documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim`}
          >
            {t('cmsui.undo.title')}
          </h1>
          <p className="text-sm text-quanta-iron">
            {t('cmsui.undo.description')}
          </p>
        </header>

        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end gap-4">
            <SearchField
              aria-label={t('cmsui.undo.searchLabel')}
              placeholder={t('cmsui.undo.searchPlaceholder')}
              value={query}
              onChange={(value) => {
                setQuery(value);
                showPage(0);
              }}
              className="max-w-[560px] flex-1"
            />
            <DatePicker
              label={t('cmsui.undo.date')}
              value={day}
              onChange={(value) => {
                setDay(value);
                showPage(0);
              }}
            />
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {t('cmsui.undo.resultsCount', { count: shown.length })}
          </p>

          {result && !running && (
            <p
              role={result.ok ? 'status' : 'alert'}
              className={`
                text-[13px] leading-[18px]
                ${result.ok ? 'text-quanta-turtle' : 'text-quanta-candy'}
              `}
            >
              {result.ok ? (
                t('cmsui.undo.done', { count: result.count })
              ) : (
                <>
                  {t('cmsui.undo.error')}{' '}
                  <span className="text-quanta-iron">{result.error}</span>
                </>
              )}
            </p>
          )}

          {shown.length === 0 ? (
            <p className="text-sm text-quanta-iron">
              {search || date
                ? t('cmsui.undo.noMatches')
                : t('cmsui.undo.empty')}
            </p>
          ) : (
            <>
              <Table
                aria-label={t('cmsui.undo.transactions')}
                selectionMode="multiple"
                selectionBehavior="toggle"
                selectedKeys={selected}
                onSelectionChange={setSelected}
                className="max-h-none"
              >
                <TableHeader>
                  <Column isRowHeader>{t('cmsui.undo.what')}</Column>
                  <Column width={140}>{t('cmsui.undo.who')}</Column>
                  <Column width={200}>{t('cmsui.undo.when')}</Column>
                </TableHeader>
                <TableBody items={pageRows}>
                  {(row) => (
                    <Row id={row.id}>
                      <Cell>
                        <span className="flex min-w-0 flex-col">
                          <span className="flex min-w-0 items-center gap-2">
                            {row.isUndo && (
                              <span
                                className={`
                                  shrink-0 rounded-full bg-quanta-cream px-2 py-0.5 text-xs
                                  font-semibold text-quanta-bronze
                                `}
                              >
                                {t('cmsui.undo.undoBadge')}
                              </span>
                            )}
                            {row.title ? (
                              <span className="truncate">{row.title}</span>
                            ) : (
                              <>
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">
                                  {t('cmsui.undo.noDescription')}
                                </span>
                              </>
                            )}
                          </span>
                          {row.detail && (
                            <span
                              className={`
                                truncate font-mono text-xs text-quanta-pigeon
                                group-selected/row:text-quanta-air
                              `}
                            >
                              {row.detail}
                            </span>
                          )}
                        </span>
                      </Cell>
                      <Cell>{row.user}</Cell>
                      <Cell>
                        <span className="tabular-nums">
                          {formatTime(row.time, i18n.language)}
                        </span>
                      </Cell>
                    </Row>
                  )}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <Button
                    variant="primary"
                    accent
                    isDisabled={selectedRows.length === 0}
                    isPending={running}
                    onPress={() => setConfirming(true)}
                  >
                    {t('cmsui.undo.run')}
                  </Button>
                  <span className="text-[13px] text-quanta-iron">
                    {t('cmsui.undo.selectedCount', {
                      count: selectedRows.length,
                    })}
                  </span>
                </div>
                <Pagination
                  totalPages={totalPages}
                  currentPage={currentPage}
                  onPageChange={showPage}
                  aria-label={t('cmsui.undo.pages')}
                  prevLabel={t('cmsui.undo.previousPage')}
                  nextLabel={t('cmsui.undo.nextPage')}
                  pageLabel={t('cmsui.undo.page')}
                />
              </div>
            </>
          )}
        </div>
        <UndoDialog
          count={selectedRows.length}
          includesSystem={selectedRows.some((row) => row.isSystem)}
          isOpen={confirming}
          onCancel={() => setConfirming(false)}
          onConfirm={undo}
        />
      </Container>
    </main>
  );
}
