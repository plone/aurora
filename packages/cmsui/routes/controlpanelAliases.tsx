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
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import { LinkIcon } from '@plone/icons';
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
  isPath,
  isTarget,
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
  await requireAuthCookie(request, context);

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

const INVALID_PATHS =
  'The paths must start with a slash. The target can also be a full URL.';

const errorMessage = (error: unknown) =>
  (error as BackendError | undefined)?.data?.message ??
  (error instanceof Error ? error.message : 'Request failed');

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);

  const cli = context.get(ploneClientContext);
  const form = await request.formData();
  const intent = form.get('intent') as AliasesIntent | null;

  const failure = (error: string, status = 400, csvErrors?: CsvError[]) =>
    data<AliasesActionResult>(
      { ok: false, intent, error, csvErrors },
      { status },
    );

  /** Removes them, and returns the ones the backend didn't find. */
  const removeAliases = async (paths: string[]) => {
    const { data: body } = await cli.deleteAliases({
      path: '',
      data: { items: paths.map((path) => ({ path })) },
    });
    return (body as { failed?: string[] } | undefined)?.failed ?? [];
  };
  const addAlias = (path: string, target: string, datetime?: string) =>
    cli.createAliases({
      data: {
        items: [{ path, 'redirect-to': target, ...(datetime && { datetime }) }],
      },
    });

  try {
    switch (intent) {
      case 'add': {
        const path = form.get('path');
        const target = form.get('target');
        if (!isPath(path) || !isTarget(target)) {
          return failure(INVALID_PATHS);
        }
        await addAlias(path, target);
        return { ok: true, intent } satisfies AliasesActionResult;
      }
      case 'edit': {
        const oldPath = form.get('oldPath');
        const oldTarget = form.get('oldTarget');
        const path = form.get('path');
        const target = form.get('target');
        const datetime = form.get('datetime')?.toString() || undefined;
        if (
          !isPath(oldPath) ||
          !isTarget(oldTarget) ||
          !isPath(path) ||
          !isTarget(target)
        ) {
          return failure(INVALID_PATHS);
        }
        if (path !== oldPath) {
          // The old one only goes away once the new one is there.
          await addAlias(path, target, datetime);
          await removeAliases([oldPath]);
        } else if (target !== oldTarget) {
          // The backend refuses a path that is already an alias, so the old
          // one has to go first.
          await removeAliases([oldPath]);
          try {
            await addAlias(path, target, datetime);
          } catch (error) {
            try {
              await addAlias(oldPath, oldTarget, datetime);
            } catch {
              return failure(
                `${errorMessage(error)} The alternative URL ${oldPath} could not be restored: save it again with a valid target.`,
              );
            }
            throw error;
          }
        }
        return { ok: true, intent } satisfies AliasesActionResult;
      }
      case 'remove': {
        const paths = form.getAll('path').filter(isPath);
        if (paths.length === 0) {
          return failure('No alias selected.');
        }
        const failed = await removeAliases(paths);
        if (failed.length > 0) {
          return failure(failed.join(', '));
        }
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
      errorMessage(error),
      typeof status === 'number' ? status : 400,
      body?.csv_errors,
    );
  }
}

const showToast = (item: ToastItem) =>
  config.getUtility({ name: 'show', type: 'toast' }).method(item);

type OpenModal =
  | { type: 'add' }
  | { type: 'edit'; alias: AliasModalValues; datetime: string }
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

  const navigate = (
    next: Partial<AliasesSearch>,
    options?: { replace?: boolean },
  ) => setSearchParams(aliasesSearchParams({ ...search, ...next }), options);
  const isFiltered = Boolean(
    search.query ||
    search.manual ||
    search.createdAfter ||
    search.createdBefore,
  );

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
        <ToolbarBackButton
          aria-label={t('cmsui.urlManagement.back')}
          href="/@@controlpanel"
        />
      </Plug>
      <Container
        width="default"
        className={`
          route-controlpanel px-4 pt-6 pb-16
          md:px-12 md:pt-12
        `}
      >
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-[1_1_320px] flex-col gap-1">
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
            <p className="max-w-prose text-sm text-quanta-iron">
              {t('cmsui.urlManagement.description')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canUpload && (
              <Button
                variant="neutral"
                accent
                onPress={() => openModal({ type: 'upload' })}
              >
                {t('cmsui.urlManagement.bulkUpload')}
              </Button>
            )}
            <Button
              variant="primary"
              accent
              onPress={() => openModal({ type: 'add' })}
            >
              {t('cmsui.urlManagement.addAlias')}
            </Button>
          </div>
        </header>

        <div className="flex flex-col gap-4">
          <AliasesFilters
            values={search}
            filterByDateRange={filterByDateRange}
            onFilter={(values, options) =>
              navigate({ ...values, page: 0 }, options)
            }
          />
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
                datetime: alias.datetime,
              })
            }
            onRemove={(paths) => submit({ intent: 'remove', path: paths })}
            isRemoving={busy && fetcher.formData?.get('intent') === 'remove'}
            onClearFilters={
              isFiltered
                ? () =>
                    navigate({
                      query: '',
                      manual: '',
                      createdAfter: '',
                      createdBefore: '',
                      page: 0,
                    })
                : undefined
            }
          />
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
                  datetime: modal.datetime,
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
