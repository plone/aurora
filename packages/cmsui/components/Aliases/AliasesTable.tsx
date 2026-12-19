import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Selection } from 'react-aria-components';
import {
  Button,
  Cell,
  Column,
  Pagination,
  Row,
  Table,
  TableBody,
  TableHeader,
  ToggleButton,
  ToggleButtonGroup,
} from '@plone/quanta';
import { ArrowleftIcon, ArrowrightIcon, EditIcon } from '@plone/icons';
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
};

function AliasDate({ datetime }: { datetime: string }) {
  const { i18n } = useTranslation();
  const date = new Date(datetime);
  if (Number.isNaN(date.getTime())) return <>{datetime}</>;
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options)
      .format(date)
      .replace('\u202F', ' ');
  return (
    <time
      dateTime={datetime}
      title={format({ dateStyle: 'full', timeStyle: 'short' })}
    >
      {format({ year: 'numeric', month: 'numeric', day: 'numeric' })}
    </time>
  );
}

function SinglePage() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('cmsui.urlManagement.pagination')}
      className="flex items-center gap-1"
    >
      <Button aria-label={t('cmsui.urlManagement.previousPage')} isDisabled>
        <ArrowleftIcon size="sm" />
      </Button>
      <Button
        aria-label={`${t('cmsui.urlManagement.page')} 1`}
        aria-current="page"
        variant="primary"
        accent
        className="min-w-9 px-2 tabular-nums"
      >
        1
      </Button>
      <Button aria-label={t('cmsui.urlManagement.nextPage')} isDisabled>
        <ArrowrightIcon size="sm" />
      </Button>
    </nav>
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
}: AliasesTableProps) {
  const { t } = useTranslation();
  const [selection, setSelection] = useState<Selection>(new Set());

  const selectedPaths =
    selection === 'all'
      ? aliases.map((alias) => alias.path)
      : aliases
          .map((alias) => alias.path)
          .filter((path) => selection.has(path));
  const totalPages = pageSize ? Math.ceil(total / pageSize) : 1;

  return (
    <div className="aliases-table flex flex-col gap-4">
      <Table
        aria-label={t('cmsui.urlManagement.existingAliases')}
        selectionMode="multiple"
        selectionBehavior="toggle"
        selectedKeys={selection}
        onSelectionChange={setSelection}
        className="max-h-none"
      >
        <TableHeader>
          <Column isRowHeader width="3fr" minWidth={280}>
            {t('cmsui.urlManagement.alias')}
          </Column>
          <Column width="1.2fr" minWidth={160}>
            {t('cmsui.urlManagement.date')}
          </Column>
          <Column width={96}>{t('cmsui.urlManagement.manual')}</Column>
        </TableHeader>
        <TableBody
          renderEmptyState={() => (
            <p className="px-4 py-6 text-quanta-pigeon">
              {t('cmsui.urlManagement.empty')}
            </p>
          )}
        >
          {aliases.map((alias) => (
            <Row key={alias.path} id={alias.path} textValue={alias.path}>
              <Cell>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {alias.path}
                    <span aria-hidden="true"> → </span>
                    <span className="sr-only">
                      {t('cmsui.urlManagement.redirectsTo')}
                    </span>{' '}
                    {aliasTarget(alias)}
                  </span>
                  <Button
                    variant="icon"
                    size="S"
                    aria-label={t('cmsui.urlManagement.editAlias', {
                      path: alias.path,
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
                {alias.manual
                  ? t('cmsui.urlManagement.yes')
                  : t('cmsui.urlManagement.no')}
              </Cell>
            </Row>
          ))}
        </TableBody>
      </Table>

      <div className="flex flex-wrap items-center justify-between gap-4">
        {totalPages > 1 ? (
          <Pagination
            totalPages={totalPages}
            currentPage={page}
            onPageChange={onPageChange}
            aria-label={t('cmsui.urlManagement.pagination')}
            prevLabel={t('cmsui.urlManagement.previousPage')}
            nextLabel={t('cmsui.urlManagement.nextPage')}
            pageLabel={t('cmsui.urlManagement.page')}
          />
        ) : (
          <SinglePage />
        )}
        <div className="flex items-center gap-2 text-sm text-quanta-iron">
          <span id="aliases-page-size">{t('cmsui.urlManagement.show')}</span>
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
      </div>

      <div>
        <Button
          variant="primary"
          accent
          isDisabled={selectedPaths.length === 0}
          isPending={isRemoving}
          onPress={() => {
            onRemove(selectedPaths);
            setSelection(new Set());
          }}
        >
          {t('cmsui.urlManagement.removeSelected')}
        </Button>
      </div>
    </div>
  );
}
