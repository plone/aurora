import {
  RouterContextProvider,
  useLoaderData,
  useSearchParams,
  type LoaderFunctionArgs,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';
import { useTranslation } from 'react-i18next';
import { flattenToAppURL } from '@plone/helpers';
import { requireAuthCookie } from '@plone/react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { Container } from '@plone/quanta';
import { Plug } from '@plone/layout/components/Pluggable';
import ToolbarBackButton from '@plone/layout/components/Toolbar/ToolbarBackButton/ToolbarBackButton';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import { breadcrumbTrail } from '../components/ContentForm/EditorBreadcrumbs';
import type { VersionSchema } from '../components/History/compareVersions';
import {
  versionEntries,
  versionsToCompare,
} from '../components/History/history';
import { ReviewChanges } from '../components/History/ReviewChanges';

// The component renders the document title, translated. Without this, the
// title of the CMS UI layout, the one of the content, would be there too.
export const meta = () => [];

/** Only what the comparison reads of a version. */
function comparedData(content: Content, schema: VersionSchema): Content {
  // The middleware only does it for the current version.
  config
    .getUtility({ name: 'default', type: 'migrateContent' })
    .method(content);
  const names = (schema.fieldsets ?? []).flatMap(({ fields }) => fields);
  const values = content as unknown as Record<string, unknown>;
  return flattenToAppURL(
    Object.fromEntries(
      [...names, 'blocks', 'blocks_layout']
        .filter((name) => name in values)
        .map((name) => [name, values[name]]),
    ),
  ) as unknown as Content;
}

export async function loader({
  request,
  params,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  const path = `/${params['*'] || ''}`;
  const cli = context.get(ploneClientContext);
  const content = context.get(ploneContentContext);
  const [{ data: history }, { data: type }] = await Promise.all([
    cli.getHistory({ path: path.replace(/^\//, '') }),
    cli.getType({ type: content['@type'] }),
  ]);
  const schema: VersionSchema = {
    fieldsets: type.fieldsets.map(({ fields }) => ({ fields })),
    properties: type.properties as VersionSchema['properties'],
  };
  const versions = versionEntries(history);
  const compared = versionsToCompare(
    versions,
    new URL(request.url).searchParams,
  );
  const contents =
    compared &&
    (await Promise.all(
      [compared.base, compared.compare].map((version) =>
        cli.getHistoryVersion({ path, version }),
      ),
    ));
  const breadcrumbs = content['@components']?.breadcrumbs;

  return {
    path,
    title: content.title,
    breadcrumbs: breadcrumbs && flattenToAppURL(breadcrumbs),
    versions: flattenToAppURL(versions),
    schema,
    comparison:
      compared && contents
        ? {
            ...compared,
            baseContent: comparedData(contents[0].data, schema),
            compareContent: comparedData(contents[1].data, schema),
          }
        : undefined,
  };
}

/** The display is only for the browser: a change of it loads nothing. */
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  const isSame =
    currentUrl.pathname === nextUrl.pathname &&
    ['base', 'compare'].every(
      (name) =>
        currentUrl.searchParams.get(name) === nextUrl.searchParams.get(name),
    );
  return isSame && currentUrl.search !== nextUrl.search
    ? false
    : defaultShouldRevalidate;
}

export default function Diff() {
  const { path, title, breadcrumbs, versions, schema, comparison } =
    useLoaderData<typeof loader>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();

  const setParams = (values: Record<string, string>) =>
    setSearchParams(
      (params) => {
        for (const [name, value] of Object.entries(values)) {
          params.set(name, value);
        }
        return params;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <>
      <title>
        {t('cmsui.history.diff.heading', {
          title,
          interpolation: { escapeValue: false },
        })}
      </title>
      <Plug
        pluggable="toolbar-top"
        id="button-back"
        dependencies={[path] as any}
      >
        <ToolbarBackButton href={`/@@history${path}`} />
      </Plug>
      <main>
        <Container
          width="default"
          className={`
            route-diff px-4 pt-6 pb-16
            md:px-12 md:pt-12
          `}
        >
          <ReviewChanges
            title={title}
            versions={versions}
            comparison={comparison as any}
            schema={schema}
            view={searchParams.get('view') === 'unified' ? 'unified' : 'split'}
            breadcrumbs={breadcrumbTrail(breadcrumbs, t('cmsui.editor.home'))}
            onCompare={(base, compare) =>
              setParams({ base: String(base), compare: String(compare) })
            }
            onViewChange={(view) => setParams({ view })}
          />
        </Container>
      </main>
    </>
  );
}
