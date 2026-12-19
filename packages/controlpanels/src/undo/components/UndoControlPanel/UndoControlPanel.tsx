import { useCallback, useMemo, useState } from 'react';
import {
  useLocale,
  type DateValue,
  type Selection,
  VisuallyHidden,
} from 'react-aria-components';
import {
  Button,
  Cell,
  Column,
  DatePicker,
  Dialog,
  Heading,
  Modal,
  Pagination,
  Row,
  SearchField,
  Table,
  TableBody,
  TableHeader,
  Badge,
} from '@plone/quanta';

import {
  useNotify,
  useTranslate,
} from '../../../provider/ControlPanelsProvider';
import { useDriverData } from '../../../content-types/useDriverData';
import { useUndoDriver } from '../../driver';
import { messages } from '../../messages';
import type { Transaction } from '../../types';

export interface UndoControlPanelProps {
  /** How many transactions a page shows. */
  pageSize?: number;
}

// Who made the transactions without a user.
const ZOPE = 'Zope';

/** Asks before the selected transactions are undone. */
function ConfirmUndoDialog({
  transactions,
  isOpen,
  isUndoing,
  onConfirm,
  onCancel,
}: {
  transactions: Transaction[];
  isOpen: boolean;
  isUndoing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTranslate();
  const count = transactions.length;
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onCancel()}
      isDismissable={!isUndoing}
    >
      <Dialog
        role="alertdialog"
        className="mx-auto flex w-full flex-col gap-4 p-8"
      >
        <Heading slot="title" className="text-xl font-semibold">
          {count === 1
            ? t(messages.confirmTitle)
            : t(messages.confirmTitleMany, { count })}
        </Heading>
        <p className="text-sm">{t(messages.confirmDescription)}</p>
        {transactions.some((transaction) => transaction.user === null) && (
          <p
            className={`
              rounded-lg border border-quanta-flamingo bg-quanta-ballet px-3 py-2 text-[13px]
              leading-[18px] text-quanta-wine
            `}
          >
            {t(messages.confirmSystem)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button onPress={onCancel} isDisabled={isUndoing}>
            {t(messages.cancel)}
          </Button>
          <Button
            variant="destructive"
            accent
            onPress={onConfirm}
            isPending={isUndoing}
          >
            {t(messages.undo)}
          </Button>
        </div>
      </Dialog>
    </Modal>
  );
}

/**
 * The Undo control panel: the site's transactions, newest first, filtered by
 * user, path or day, and undoing the ones selected on the page after asking.
 */
export function UndoControlPanel({ pageSize = 20 }: UndoControlPanelProps) {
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

  const undo = async () => {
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
      setConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <SearchField
          aria-label={t(messages.filter)}
          placeholder={t(messages.filterPlaceholder)}
          value={query}
          onChange={(value) => {
            setQuery(value);
            showPage(0);
          }}
          className="w-full max-w-md"
          aria-controls="results"
        />
        <DatePicker
          label={t(messages.date)}
          value={day}
          onChange={(value) => {
            setDay(value);
            showPage(0);
          }}
          aria-controls="results"
        />
      </div>

      <VisuallyHidden aria-live="polite" aria-atomic="true">
        {data ? t(messages.found, { count: shown.length }) : ''}
      </VisuallyHidden>

      <div id="results" role="region">
        {error ? (
          <div role="alert" className="flex items-center gap-3 text-sm">
            <span>{t(messages.loadError)}</span>
            <Button onPress={() => void reload()}>{t(messages.retry)}</Button>
          </div>
        ) : (
          <Table
            aria-label={t(messages.transactions)}
            selectionMode="multiple"
            selectionBehavior="toggle"
            selectedKeys={selected}
            onSelectionChange={setSelected}
            className="max-h-none"
          >
            <TableHeader>
              <Column id="what" resizable={false} isRowHeader>
                {t(messages.columnWhat)}
              </Column>
              <Column id="who" width={140}>
                {t(messages.columnWho)}
              </Column>
              <Column id="when" width={200}>
                {t(messages.columnWhen)}
              </Column>
            </TableHeader>
            <TableBody
              items={pageRows}
              renderEmptyState={() => (
                <div className="p-4 text-sm">
                  {isLoading && !data
                    ? t(messages.loading)
                    : search || date
                      ? t(messages.noMatches)
                      : t(messages.empty)}
                </div>
              )}
            >
              {(row) => {
                // The note, with the path it was made on below; or the path.
                const title = row.note || row.path;
                const detail = row.note ? row.path : '';
                return (
                  <Row id={row.id} textValue={title || row.time}>
                    <Cell>
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          {row.isUndo && (
                            <Badge color="warning">
                              {t(messages.undoBadge)}
                            </Badge>
                          )}
                          {title ? (
                            <span className="truncate">{title}</span>
                          ) : (
                            <>
                              <span aria-hidden="true">—</span>
                              <VisuallyHidden>
                                {t(messages.noDescription)}
                              </VisuallyHidden>
                            </>
                          )}
                        </span>
                        {detail && (
                          <span className="truncate font-mono text-xs text-quanta-pigeon">
                            {detail}
                          </span>
                        )}
                      </span>
                    </Cell>
                    <Cell>{row.user ?? ZOPE}</Cell>
                    <Cell>
                      <span className="tabular-nums">
                        {formatTime(row.time)}
                      </span>
                    </Cell>
                  </Row>
                );
              }}
            </TableBody>
          </Table>
        )}

        {shown.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <Button
                variant="primary"
                accent
                isDisabled={selectedRows.length === 0}
                isPending={isUndoing}
                onPress={() => setConfirming(true)}
              >
                {t(messages.undo)}
              </Button>
              {/* <Plug
                pluggable="toolbar-top"
                id="undo-button"
                dependencies={[selectedRows.length, isUndoing, t]}
              >      
                <button
                  type="button"
                  aria-label={t(messages.undo)}
                  title={t(messages.undo)}
                  className="primary"
                  key={selectedRows.length}
                  disabled={isUndoing || selectedRows.length === 0 || isUndoing}
                  onClick={() => setConfirming(true)}
                >
                  <UndoIcon />
                </button>
              </Plug> */}
              <span className="text-[13px] text-quanta-pigeon">
                {t(messages.selected, { count: selectedRows.length })}
              </span>
            </div>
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
        )}
      </div>

      <ConfirmUndoDialog
        transactions={selectedRows}
        isOpen={confirming}
        isUndoing={isUndoing}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void undo()}
      />
    </div>
  );
}
