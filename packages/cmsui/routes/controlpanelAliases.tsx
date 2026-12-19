import { useEffect, useState } from 'react';
import {
  data,
  redirect,
  RouterContextProvider,
  useFetcher,
  useLoaderData,
  useSearchParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { useTranslation } from 'react-i18next';
import config from '@plone/registry';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import { Button, Container, Link } from '@plone/quanta';
import { Plug } from '@plone/layout/components/Pluggable';
import { type ToastItem } from '@plone/layout/config/toast';
import { ArrowleftIcon, LinkIcon } from '@plone/icons';
import { AliasesFilters } from '../components/Aliases/AliasesFilters';
import {
  AliasesTable,
  PAGE_SIZES,
  type PageSize,
} from '../components/Aliases/AliasesTable';
import {
  AliasModal,
  type AliasModalValues,
} from '../components/Aliases/AliasModal';
import { UploadAliasesModal } from '../components/Aliases/UploadAliasesModal';
import {
  aliasTarget,
  type Alias,
  type AliasesFilterValues,
  type CsvError,
} from '../components/Aliases/types';

const DEFAULT_PAGE_SIZE: PageSize = 10;
const ALL_ALIASES = 99999999;

export type AliasesSearch = AliasesFilterValues & {
  page: number;
  pageSize: PageSize;
};

const isDate = (value: string | null): value is string =>
  Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));

export function parseAliasesSearch(params: URLSearchParams): AliasesSearch {
  const manual = params.get('manual');
  const size = params.get('size');
  const pageSize =
    size === 'all'
      ? 0
      : (PAGE_SIZES.find((value) => value && String(value) === size) ??
        DEFAULT_PAGE_SIZE);
  const page = Number(params.get('page'));

  return {
    query: params.get('q')?.trim() ?? '',
    manual: manual === 'yes' || manual === 'no' ? manual : '',
    createdBefore: isDate(params.get('before')) ? params.get('before')! : '',
    createdAfter: isDate(params.get('after')) ? params.get('after')! : '',
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    pageSize,
  };
}

export function aliasesSearchParams(search: AliasesSearch) {
  const params = new URLSearchParams();
  if (search.query) params.set('q', search.query);
  if (search.manual) params.set('manual', search.manual);
  if (search.createdAfter) params.set('after', search.createdAfter);
  if (search.createdBefore) params.set('before', search.createdBefore);
  if (search.pageSize !== DEFAULT_PAGE_SIZE) {
    params.set('size', search.pageSize ? String(search.pageSize) : 'all');
  }
  if (search.page > 0) params.set('page', String(search.page + 1));
  return params;
}

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const url = new URL(request.url);
  const search = parseAliasesSearch(url.searchParams);
  const cli = context.get(ploneClientContext);

  const site = await cli.getSite().catch(() => undefined);
  const filterByDate = site?.data.features?.filter_aliases_by_date;
  const filterByDateRange = filterByDate === true;

  const { data: aliases } = await cli.getAllAliases({
    query: search.query
      ? search.query.startsWith('/')
        ? search.query
        : `/${search.query}`
      : undefined,
    manual: search.manual ? search.manual === 'yes' : undefined,
    ...(filterByDateRange
      ? {
          start: search.createdAfter || undefined,
          end: search.createdBefore || undefined,
        }
      : { datetime: search.createdBefore || undefined }),
    batchStart: search.page * search.pageSize,
    batchSize: search.pageSize || ALL_ALIASES,
  });

  if (aliases.items.length === 0 && search.page > 0 && search.pageSize) {
    const lastPage = Math.max(
      0,
      Math.ceil(aliases.items_total / search.pageSize) - 1,
    );
    const params = aliasesSearchParams({ ...search, page: lastPage });
    throw redirect(`${url.pathname}${params.size ? `?${params}` : ''}`);
  }

  return {
    search,
    aliases: aliases.items as Alias[],
    total: aliases.items_total,
    filterByDateRange,
    canUpload: filterByDate !== undefined,
  };
}

export type AliasesIntent = 'add' | 'edit' | 'remove' | 'upload';

export type AliasesActionResult =
  | { ok: true; intent: AliasesIntent; count?: number }
  | {
      ok: false;
      intent: AliasesIntent | null;
      error: string;
      csvErrors?: CsvError[];
    };

type BackendError = {
  status?: number | string;
  data?: { message?: string; csv_errors?: CsvError[] };
};

const isPath = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const cli = context.get(ploneClientContext);
  const form = await request.formData();
  const intent = form.get('intent') as AliasesIntent | null;

  const failure = (error: string, status = 400, csvErrors?: CsvError[]) =>
    data<AliasesActionResult>(
      { ok: false, intent, error, csvErrors },
      { status },
    );

  const removeAliases = (paths: string[]) =>
    cli.deleteAliases({
      path: '',
      data: { items: paths.map((path) => ({ path })) },
    });
  const addAlias = (path: string, target: string) =>
    cli.createAliases({
      data: { items: [{ path, 'redirect-to': target }] },
    });

  try {
    switch (intent) {
      case 'add': {
        const path = form.get('path');
        const target = form.get('target');
        if (!isPath(path) || !isPath(target)) {
          return failure('The paths must start with a slash.');
        }
        await addAlias(path, target);
        return { ok: true, intent } satisfies AliasesActionResult;
      }
      case 'edit': {
        const oldPath = form.get('oldPath');
        const oldTarget = form.get('oldTarget');
        const path = form.get('path');
        const target = form.get('target');
        if (
          !isPath(oldPath) ||
          !isPath(oldTarget) ||
          !isPath(path) ||
          !isPath(target)
        ) {
          return failure('The paths must start with a slash.');
        }
        await removeAliases([oldPath]);
        try {
          await addAlias(path, target);
        } catch (error) {
          await addAlias(oldPath, oldTarget).catch(() => undefined);
          throw error;
        }
        return { ok: true, intent } satisfies AliasesActionResult;
      }
      case 'remove': {
        const paths = form.getAll('path').filter(isPath);
        if (paths.length === 0) {
          return failure('No alias selected.');
        }
        await removeAliases(paths);
        return {
          ok: true,
          intent,
          count: paths.length,
        } satisfies AliasesActionResult;
      }
      case 'upload': {
        const file = form.get('file');
        if (typeof file !== 'object' || !file || file.size === 0) {
          return failure('No CSV file.');
        }
        await cli.uploadAliases({ file });
        return { ok: true, intent } satisfies AliasesActionResult;
      }
      default:
        return failure(`Unknown intent: ${intent}`);
    }
  } catch (error) {
    const { status, data: body } = (error ?? {}) as BackendError;
    return failure(
      body?.message ??
        (error instanceof Error ? error.message : 'Request failed'),
      typeof status === 'number' ? status : 400,
      body?.csv_errors,
    );
  }
}

const showToast = (item: ToastItem) =>
  config.getUtility({ name: 'show', type: 'toast' }).method(item);

type OpenModal =
  | { type: 'add' }
  | { type: 'edit'; alias: AliasModalValues }
  | { type: 'upload' }
  | null;

export default function AliasesControlPanel() {
  const { search, aliases, total, filterByDateRange, canUpload } =
    useLoaderData<typeof loader>();
  const { t } = useTranslation();
  const [, setSearchParams] = useSearchParams();
  const fetcher = useFetcher<AliasesActionResult>();
  const [modal, setModal] = useState<OpenModal>(null);
  const [result, setResult] = useState<AliasesActionResult | null>(null);
  const busy = fetcher.state !== 'idle';

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return;
    const outcome = fetcher.data;
    setResult(outcome);
    if (outcome.ok) {
      setModal(null);
      showToast({
        title: t(`cmsui.urlManagement.success.${outcome.intent}`, {
          count: outcome.count,
        }),
        icon: <LinkIcon />,
      });
    } else if (outcome.intent === 'remove') {
      showToast({
        title: t('cmsui.urlManagement.removeFailed'),
        description: outcome.error,
        icon: <LinkIcon />,
        className: 'error',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const openModal = (next: OpenModal) => {
    setResult(null);
    setModal(next);
  };

  const navigate = (next: Partial<AliasesSearch>) =>
    setSearchParams(aliasesSearchParams({ ...search, ...next }));

  const submit = (values: Record<string, string | string[] | Blob>) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries(values)) {
      for (const item of Array.isArray(value) ? value : [value]) {
        formData.append(name, item);
      }
    }
    fetcher.submit(formData, {
      method: 'post',
      encType: 'multipart/form-data',
    });
  };

  const modalError =
    result && !result.ok && result.intent === modal?.type
      ? result.error
      : undefined;

  return (
    <main className="route-aliases">
      <Plug pluggable="toolbar-top" id="button-back">
        <Link aria-label={t('cmsui.urlManagement.back')} href="/@@controlpanel">
          <ArrowleftIcon />
        </Link>
      </Plug>
      <Container
        width="default"
        className={`
          route-controlpanel px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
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
              className={`
                documentFirstHeading text-[28px] leading-[34px] font-bold text-quanta-denim
              `}
            >
              {t('cmsui.urlManagement.title')}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              accent
              onPress={() => openModal({ type: 'add' })}
            >
              {t('cmsui.urlManagement.addAlias')}
            </Button>
            {canUpload && (
              <Button
                variant="neutral"
                accent
                onPress={() => openModal({ type: 'upload' })}
              >
                {t('cmsui.urlManagement.bulkUpload')}
              </Button>
            )}
          </div>
        </header>

        <div className="flex flex-col gap-12">
          <section aria-labelledby="aliases-filters-title">
            <h2
              id="aliases-filters-title"
              className="mb-4 text-lg font-semibold text-quanta-denim"
            >
              {t('cmsui.urlManagement.filters')}
            </h2>
            <AliasesFilters
              key={JSON.stringify([
                search.query,
                search.manual,
                search.createdBefore,
                search.createdAfter,
              ])}
              values={search}
              filterByDateRange={filterByDateRange}
              onFilter={(values) => navigate({ ...values, page: 0 })}
            />
          </section>

          <section aria-labelledby="aliases-list-title">
            <h2
              id="aliases-list-title"
              className="mb-1 text-lg font-semibold text-quanta-denim"
            >
              {t('cmsui.urlManagement.existingAliases')}
            </h2>
            <p className="mb-4 text-sm text-quanta-pigeon">
              {t('cmsui.urlManagement.existingAliasesHelp')}
            </p>
            <AliasesTable
              key={`${search.page}-${search.pageSize}-${total}`}
              aliases={aliases}
              total={total}
              page={search.page}
              pageSize={search.pageSize}
              onPageChange={(page) => navigate({ page })}
              onPageSizeChange={(pageSize) => navigate({ pageSize, page: 0 })}
              onEdit={(alias) =>
                openModal({
                  type: 'edit',
                  alias: { path: alias.path, target: aliasTarget(alias) },
                })
              }
              onRemove={(paths) => submit({ intent: 'remove', path: paths })}
              isRemoving={busy && fetcher.formData?.get('intent') === 'remove'}
            />
          </section>
        </div>
      </Container>

      <AliasModal
        key={modal?.type === 'edit' ? modal.alias.path : 'add'}
        isOpen={modal?.type === 'add' || modal?.type === 'edit'}
        onOpenChange={(open) => !open && setModal(null)}
        alias={modal?.type === 'edit' ? modal.alias : undefined}
        isPending={busy}
        error={modalError}
        onSubmit={(values) =>
          submit(
            modal?.type === 'edit'
              ? {
                  intent: 'edit',
                  oldPath: modal.alias.path,
                  oldTarget: modal.alias.target,
                  ...values,
                }
              : { intent: 'add', ...values },
          )
        }
      />
      {canUpload && (
        <UploadAliasesModal
          isOpen={modal?.type === 'upload'}
          onOpenChange={(open) => !open && setModal(null)}
          isPending={busy}
          error={modalError}
          csvErrors={
            result && !result.ok && modal?.type === 'upload'
              ? result.csvErrors
              : undefined
          }
          onUpload={(file) => submit({ intent: 'upload', file })}
        />
      )}
    </main>
  );
}
