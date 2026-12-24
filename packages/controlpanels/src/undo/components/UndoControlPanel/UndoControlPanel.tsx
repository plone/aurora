import { useCallback, useMemo, useState } from 'react';
import {
  useLocale,
  type DateValue,
  type Selection,
} from 'react-aria-components';
import {
  Badge,
  Button,
  Cell,
  Column,
  DatePicker,
  Link,
  Pagination,
  Row,
  SearchField,
  Table,
  TableBody,
  TableHeader,
  Toolbar,
} from '@plone/quanta';
import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../shared/useDriverData';
import { useUndoDriver } from '../../driver';
import { messages } from '../../messages';
import { ConfirmUndoDialog } from './ConfirmUndoDialog';

export interface UndoControlPanelProps {
  /** How many transactions a page shows. */
  pageSize?: number;
  /** Where the site setup lives. Without it, there is no link to it. */
  siteSetupHref?: string;
}

// Who made the transactions without a user.
const ZOPE = 'Zope';

/** Always there, so that selecting a row doesn't move the list. */
function SelectionBar({
  count,
  isUndoing,
  onUndo,
  onClear,
}: {
  count: number;
  isUndoing: boolean;
  onUndo: () => void;
  onClear: () => void;
}) {
  const t = useTranslate();
  const isActive = count > 0;
  return (
    <Toolbar
      aria-label={t(messages.selection)}
      className={`
        box-border min-h-12 w-full gap-3 rounded-md px-3 py-2 text-sm
        ${isActive ? 'bg-quanta-denim text-quanta-air' : 'bg-quanta-snow text-quanta-iron'}
      `}
    >
      <span role="status">
        {isActive ? t(messages.selected, { count }) : t(messages.selectHint)}
      </span>
      {isActive && (
        <>
          <Button
            size="S"
            variant="destructive"
            isPending={isUndoing}
            onPress={onUndo}
          >
            {t(messages.undoSelected)}
          </Button>
          <Button size="S" isDisabled={isUndoing} onPress={onClear}>
            {t(messages.clearSelection)}
          </Button>
        </>
      )}
    </Toolbar>
  );
}

/**
 * The Undo control panel: the site's transactions, newest first, filtered by
 * user, path or day, and undoing the ones selected on the page after asking.
 */
export function UndoControlPanel({
  pageSize = 20,
  siteSetupHref,
}: UndoControlPanelProps) {
  const t = useTranslate();
  const notify = useNotify();
  const driver = useUndoDriver();
  const { locale } = useLocale();

  const load = useCallback(() => driver.listTransactions(), [driver]);
  const { data, error, isLoading, reload } = useDriverData(load);

  const [query, setQuery] = useState('');
  const [day, setDay] = useState<DateValue | null>(null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Selection>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);

  // The backend sends the server's local time without an offset: formatting
  // it as UTC shows it unchanged.
  const formatTime = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: 'UTC',
    });
    return (time: string) => {
      const date = new Date(`${time}Z`);
      return Number.isNaN(date.getTime()) ? time : format.format(date);
    };
  }, [locale]);

  const search = query.trim().toLocaleLowerCase();
  const date = day?.toString();
  const shown = (data ?? []).filter(
    (transaction) =>
      (!date || transaction.time.startsWith(date)) &&
      `${transaction.user ?? ZOPE} ${transaction.path} ${transaction.note}`
        .toLocaleLowerCase()
        .includes(search),
  );
  const totalPages = Math.ceil(shown.length / pageSize);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const pageRows = shown.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const selectedRows = pageRows.filter(
    (row) => selected === 'all' || selected.has(row.id),
  );

  // Only the rows on screen can be selected, so the undo acts on what is shown.
  const showPage = (next: number) => {
    setPage(next);
    setSelected(new Set());
  };

  const clearFilters = () => {
    setQuery('');
    setDay(null);
    showPage(0);
  };

  const undo = async () => {
    setConfirming(false);
    setIsUndoing(true);
    try {
      await driver.undoTransactions(selectedRows.map((row) => row.id));
      notify({
        title:
          selectedRows.length === 1
            ? t(messages.undone)
            : t(messages.undoneMany, { count: selectedRows.length }),
        variant: 'success',
      });
      setSelected(new Set());
      void reload();
    } catch (reason) {
      notify({
        title: t(messages.undoError),
        description: reason instanceof Error ? reason.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsUndoing(false);
    }
  };

  const isFiltered = Boolean(search || date);
  const first = currentPage * pageSize + 1;

  return (
    <div className="flex flex-col">
      <header className="mb-8 flex flex-col gap-1">
        {siteSetupHref && (
          <Link
            href={siteSetupHref}
            className={`
              self-start text-[13px] font-medium text-quanta-sapphire no-underline
              hover:text-quanta-royal
            `}
          >
            {t(messages.siteSetup)}
          </Link>
        )}
        <h1
          className={`documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim`}
        >
          {t(messages.title)}
        </h1>
        <p className="max-w-prose text-sm text-quanta-iron">
          {t(messages.description)}
        </p>
      </header>

      {error ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>{t(messages.loadError)}</span>
          <Button onPress={() => void reload()}>{t(messages.retry)}</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div
            role="search"
            aria-label={t(messages.filters)}
            className="flex flex-wrap items-end gap-x-4 gap-y-3"
          >
            <SearchField
              label={t(messages.filter)}
              placeholder={t(messages.filterPlaceholder)}
              value={query}
              onChange={(value) => {
                setQuery(value);
                showPage(0);
              }}
              className={`
                w-full
                sm:max-w-xs
              `}
            />
            <DatePicker
              label={t(messages.date)}
              value={day}
              onChange={(value) => {
                setDay(value);
                showPage(0);
              }}
            />
          </div>

          <SelectionBar
            count={selectedRows.length}
            isUndoing={isUndoing}
            onUndo={() => setConfirming(true)}
            onClear={() => setSelected(new Set())}
          />

          <Table
            aria-label={t(messages.transactions)}
            selectionMode="multiple"
            selectionBehavior="toggle"
            selectedKeys={selected}
            onSelectionChange={setSelected}
            className="max-h-none"
          >
            <TableHeader>
              <Column id="what" isRowHeader width="3fr" minWidth={260}>
                {t(messages.columnWhat)}
              </Column>
              <Column id="who" width="1fr" minWidth={120}>
                {t(messages.columnWho)}
              </Column>
              <Column id="when" width="1fr" minWidth={240}>
                {t(messages.columnWhen)}
              </Column>
            </TableHeader>
            <TableBody
              items={pageRows}
              renderEmptyState={() => (
                <div
                  className={`
                    flex flex-col items-center gap-3 px-4 py-10 text-quanta-iron not-italic
                  `}
                >
                  <p>
                    {isLoading && !data
                      ? t(messages.loading)
                      : isFiltered
                        ? t(messages.noMatches)
                        : t(messages.empty)}
                  </p>
                  {data && isFiltered && (
                    <Button size="S" accent onPress={clearFilters}>
                      {t(messages.clearFilters)}
                    </Button>
                  )}
                </div>
              )}
            >
              {(row) => {
                // The note, with the path it was made on below; or the path.
                const title = row.note || row.path || t(messages.noDescription);
                return (
                  <Row id={row.id} textValue={title}>
                    <Cell>
                      <div className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          {row.isUndo && (
                            <Badge color="warning">
                              {t(messages.undoBadge)}
                            </Badge>
                          )}
                          <span
                            className="truncate leading-5 font-semibold text-quanta-denim"
                            title={title}
                          >
                            {title}
                          </span>
                        </span>
                        {row.note && row.path && (
                          <span
                            className="truncate text-[13px] leading-5 text-quanta-iron"
                            title={row.path}
                          >
                            {row.path}
                          </span>
                        )}
                      </div>
                    </Cell>
                    <Cell>{row.user ?? ZOPE}</Cell>
                    <Cell>
                      <time dateTime={row.time} className="tabular-nums">
                        {formatTime(row.time)}
                      </time>
                    </Cell>
                  </Row>
                );
              }}
            </TableBody>
          </Table>

          {/* Stays on the page, so that screen readers hear it change. */}
          <div
            className={`
              flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-quanta-iron
            `}
          >
            <p role="status">
              {shown.length > 0 ? (
                t(messages.shown, {
                  first,
                  last: first + pageRows.length - 1,
                  total: shown.length,
                })
              ) : data && isFiltered ? (
                // The table shows it too, but doesn't announce it.
                <span className="sr-only">{t(messages.noMatches)}</span>
              ) : null}
            </p>
            <Pagination
              totalPages={totalPages}
              currentPage={currentPage}
              onPageChange={showPage}
              aria-label={t(messages.pages)}
              prevLabel={t(messages.previousPage)}
              nextLabel={t(messages.nextPage)}
              pageLabel={t(messages.page)}
            />
          </div>
        </div>
      )}

      <ConfirmUndoDialog
        transactions={selectedRows}
        isOpen={confirming}
        formatTime={formatTime}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void undo()}
      />
    </div>
  );
}
