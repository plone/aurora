import { useState } from 'react';
import { useIsSSR } from 'react-aria';
import { useTranslation } from 'react-i18next';
import type { Selection } from 'react-aria-components';
import {
  Button,
  Cell,
  Column,
  Heading,
  ModalSheet,
  Pagination,
  Row,
  Table,
  TableBody,
  TableHeader,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
} from '@plone/quanta';
import { EditIcon } from '@plone/icons';
import { aliasTarget, type Alias } from './types';

export const PAGE_SIZES = [10, 25, 50, 0] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export type AliasesTableProps = {
  aliases: Alias[];
  total: number;
  page: number;
  pageSize: PageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onEdit: (alias: Alias) => void;
  onRemove: (paths: string[]) => void;
  isRemoving?: boolean;
  /** Only when the list is filtered. */
  onClearFilters?: () => void;
};

function AliasDate({ datetime }: { datetime: string }) {
  const { i18n } = useTranslation();
  // The server doesn't know the time zone of the visitor, so it renders UTC,
  // and so does the first render in the browser, for the hydration to match.
  const timeZone = useIsSSR() ? 'UTC' : undefined;
  // Dates without a time zone are taken as UTC. The browser would take them as
  // local time.
  const date = new Date(
    /(Z|[+-]\d{2}:?\d{2})$/.test(datetime) ? datetime : `${datetime}Z`,
  );
  if (Number.isNaN(date.getTime())) return <>{datetime}</>;
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone })
      .format(date)
      .replace(/\u202F/g, ' ');
  return (
    <time
      dateTime={datetime}
      title={format({ dateStyle: 'full', timeStyle: 'short' })}
    >
      {format({ dateStyle: 'medium' })}
    </time>
  );
}

function OriginPill({ manual }: { manual: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={`
        rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap
        ${
          manual
            ? 'border-quanta-sky bg-quanta-arctic text-quanta-royal'
            : `border-quanta-silver bg-quanta-snow text-quanta-iron`
        }
      `}
    >
      {manual
        ? t('cmsui.urlManagement.manual')
        : t('cmsui.urlManagement.automatic')}
    </span>
  );
}

/** Always there, so that selecting a row doesn't move the list. */
function SelectionBar({
  count,
  isRemoving,
  onRemove,
  onClear,
}: {
  count: number;
  isRemoving: boolean;
  onRemove: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const isActive = count > 0;
  return (
    <Toolbar
      aria-label={t('cmsui.urlManagement.selection')}
      className={`
        box-border min-h-12 w-full gap-3 rounded-md px-3 py-2 text-sm
        ${isActive ? 'bg-quanta-denim text-quanta-air' : 'bg-quanta-snow text-quanta-iron'}
      `}
    >
      <span role="status">
        {isActive
          ? t('cmsui.urlManagement.selected', { count })
          : t('cmsui.urlManagement.selectHint')}
      </span>
      {(isActive || isRemoving) && (
        <>
          <Button
            size="S"
            variant="destructive"
            isPending={isRemoving}
            onPress={onRemove}
          >
            {t('cmsui.urlManagement.removeSelected')}
          </Button>
          <Button size="S" onPress={onClear}>
            {t('cmsui.urlManagement.clearSelection')}
          </Button>
        </>
      )}
    </Toolbar>
  );
}

/** Asks before the selected aliases are removed. */
function RemoveDialog({
  paths,
  isOpen,
  onConfirm,
  onCancel,
}: {
  paths: string[];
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
      className="[--modal-max-width:480px]"
    >
      <Heading slot="title" className="mb-2 text-xl font-bold">
        {t('cmsui.urlManagement.removeTitle', { count: paths.length })}
      </Heading>
      <p className="text-sm text-quanta-iron">
        {t('cmsui.urlManagement.removeDescription')}
      </p>
      <ul
        className={`
          mt-4 flex max-h-48 flex-col gap-1 overflow-auto rounded-md bg-quanta-snow p-3 text-sm
          wrap-anywhere text-quanta-space
        `}
      >
        {paths.map((path) => (
          <li key={path}>{path}</li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="neutral" onPress={onCancel}>
          {t('cmsui.cancel')}
        </Button>
        <Button variant="destructive" accent onPress={onConfirm}>
          {t('cmsui.urlManagement.remove')}
        </Button>
      </div>
    </ModalSheet>
  );
}

export function AliasesTable({
  aliases,
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onEdit,
  onRemove,
  isRemoving = false,
  onClearFilters,
}: AliasesTableProps) {
  const { t } = useTranslation();
  const [selection, setSelection] = useState<Selection>(new Set());
  const [isConfirming, setIsConfirming] = useState(false);

  const selectedPaths = aliases
    .map((alias) => alias.path)
    .filter((path) => selection === 'all' || selection.has(path));
  const totalPages = pageSize ? Math.ceil(total / pageSize) : 1;
  const first = page * pageSize + 1;

  return (
    <div className="aliases-table flex flex-col gap-4">
      <SelectionBar
        count={selectedPaths.length}
        isRemoving={isRemoving}
        onRemove={() => setIsConfirming(true)}
        onClear={() => setSelection(new Set())}
      />
      <Table
        aria-label={t('cmsui.urlManagement.existingAliases')}
        selectionMode="multiple"
        selectionBehavior="toggle"
        selectedKeys={selection}
        onSelectionChange={setSelection}
        className="max-h-none"
      >
        <TableHeader>
          <Column isRowHeader width="3fr" minWidth={260}>
            {t('cmsui.urlManagement.alias')}
          </Column>
          <Column width="1fr" minWidth={130}>
            {t('cmsui.urlManagement.date')}
          </Column>
          <Column width="1fr" minWidth={120}>
            {t('cmsui.urlManagement.origin')}
          </Column>
        </TableHeader>
        <TableBody
          renderEmptyState={() => (
            <div className="flex flex-col items-center gap-3 px-4 py-10 text-quanta-iron not-italic">
              <p>
                {onClearFilters
                  ? t('cmsui.urlManagement.noMatches')
                  : t('cmsui.urlManagement.empty')}
              </p>
              {onClearFilters && (
                <Button size="S" accent onPress={onClearFilters}>
                  {t('cmsui.urlManagement.clearFilters')}
                </Button>
              )}
            </div>
          )}
        >
          {aliases.map((alias) => {
            const target = aliasTarget(alias);
            return (
              <Row key={alias.path} id={alias.path} textValue={alias.path}>
                <Cell>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span
                        className="truncate leading-5 font-semibold text-quanta-denim"
                        title={alias.path}
                      >
                        {alias.path}
                      </span>
                      <span
                        className="truncate text-[13px] leading-5 text-quanta-iron"
                        title={target}
                      >
                        <span aria-hidden="true">→ </span>
                        <span className="sr-only">
                          {t('cmsui.urlManagement.redirectsTo')}{' '}
                        </span>
                        {target}
                      </span>
                    </div>
                    <Button
                      variant="icon"
                      size="S"
                      className="shrink-0"
                      aria-label={t('cmsui.urlManagement.editAlias', {
                        path: alias.path,
                        interpolation: { escapeValue: false },
                      })}
                      onPress={() => onEdit(alias)}
                    >
                      <EditIcon />
                    </Button>
                  </div>
                </Cell>
                <Cell>
                  <AliasDate datetime={alias.datetime} />
                </Cell>
                <Cell>
                  <OriginPill manual={alias.manual} />
                </Cell>
              </Row>
            );
          })}
        </TableBody>
      </Table>

      {total > 0 && (
        <div
          className={`
            flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-quanta-iron
          `}
        >
          <p role="status">
            {t('cmsui.urlManagement.shown', {
              first,
              last: first + aliases.length - 1,
              total,
            })}
          </p>
          <Pagination
            totalPages={totalPages}
            currentPage={page}
            onPageChange={onPageChange}
            aria-label={t('cmsui.urlManagement.pagination')}
            prevLabel={t('cmsui.urlManagement.previousPage')}
            nextLabel={t('cmsui.urlManagement.nextPage')}
            pageLabel={t('cmsui.urlManagement.page')}
          />
          {total > PAGE_SIZES[0] && (
            <div className="flex items-center gap-2">
              <span id="aliases-page-size">
                {t('cmsui.urlManagement.show')}
              </span>
              <ToggleButtonGroup
                aria-labelledby="aliases-page-size"
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[String(pageSize)]}
                onSelectionChange={(keys) => {
                  const [key] = [...keys];
                  if (key !== undefined) {
                    onPageSizeChange(Number(key) as PageSize);
                  }
                }}
              >
                {PAGE_SIZES.map((size) => (
                  <ToggleButton key={size} id={String(size)}>
                    {size || t('cmsui.urlManagement.all')}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </div>
          )}
        </div>
      )}

      <RemoveDialog
        paths={selectedPaths}
        isOpen={isConfirming}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          onRemove(selectedPaths);
          setSelection(new Set());
        }}
      />
    </div>
  );
}
