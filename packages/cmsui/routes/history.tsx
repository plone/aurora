import { useEffect } from 'react';
import {
  data,
  RouterContextProvider,
  useFetcher,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { useTranslation } from 'react-i18next';
import { flattenToAppURL } from '@plone/helpers';
import { HistoryIcon } from '@plone/icons';
import { requireAuthCookie } from '@plone/react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { Container } from '@plone/quanta';
import { Plug } from '@plone/layout/components/Pluggable';
import type { ToastItem } from '@plone/layout/config/toast';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import config from '@plone/registry';
import { breadcrumbTrail } from '../components/ContentForm/EditorBreadcrumbs';
import { HistoryView } from '../components/History/HistoryView';

// The component renders the document title, translated. Without this, the
// title of the CMS UI layout, the one of the content, would be there too.
export const meta = () => [];

export async function loader({
  request,
  params,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  const path = `/${params['*'] || ''}`;
  const content = context.get(ploneContentContext);
  const { data: history } = await context
    .get(ploneClientContext)
    .getHistory({ path: path.replace(/^\//, '') });
  const breadcrumbs = content['@components']?.breadcrumbs;
  return {
    path,
    title: content.title,
    breadcrumbs: breadcrumbs && flattenToAppURL(breadcrumbs),
    history: flattenToAppURL(history),
    // The relative times are the same on the server and in the browser.
    now: new Date().toISOString(),
  };
}

/** Reverts the content to a version. */
export async function action({
  request,
  params,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  const version = (await request.formData()).get('version');
  if (typeof version !== 'string' || !/^\d+$/.test(version)) {
    return data({ ok: false as const }, { status: 400 });
  }

  try {
    await context.get(ploneClientContext).revertHistory({
      path: `/${params['*'] || ''}`,
      data: { version: Number(version) },
    });
  } catch (error) {
    const status = (error as { status?: unknown } | null)?.status;
    return data(
      { ok: false as const },
      { status: typeof status === 'number' ? status : 500 },
    );
  }
  return data({ ok: true as const });
}

const showToast = (item: ToastItem) =>
  config.getUtility({ name: 'show', type: 'toast' }).method(item);

export default function History() {
  const { path, title, breadcrumbs, history, now } =
    useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const { t } = useTranslation();

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return;
    showToast(
      fetcher.data.ok
        ? { title: t('cmsui.history.reverted'), icon: <HistoryIcon /> }
        : {
            title: t('cmsui.history.revertFailed'),
            icon: <HistoryIcon />,
            className: 'error',
          },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <>
      <title>
        {t('cmsui.history.changesTo', {
          title,
          interpolation: { escapeValue: false },
        })}
      </title>
      <Plug
        pluggable="toolbar-top"
        id="button-back"
        dependencies={[path] as any}
      >
        <ToolbarBackButton href={path} />
      </Plug>
      <main>
        <Container
          width="default"
          className={`
            route-history px-4 pt-6 pb-16
            md:px-12 md:pt-12
          `}
        >
          <HistoryView
            path={path}
            title={title}
            history={history}
            now={now}
            breadcrumbs={breadcrumbTrail(breadcrumbs, t('cmsui.editor.home'))}
            isReverting={fetcher.state !== 'idle'}
            onRevert={(version) =>
              fetcher.submit({ version: String(version) }, { method: 'post' })
            }
          />
        </Container>
      </main>
    </>
  );
}
