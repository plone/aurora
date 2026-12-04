import {
  RouterContextProvider,
  useLoaderData,
  type LoaderFunctionArgs,
} from 'react-router';
import { requireAuthCookie } from '@plone/react-router';
import { flattenToAppURL } from '@plone/helpers';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import { Container, Link } from '@plone/quanta';
import { ArrowleftIcon, SettingsIcon } from '@plone/icons';
import { Plug } from '@plone/layout/components/Pluggable';
import { useTranslation } from 'react-i18next';
import { LinksToItem } from '../components/LinksToItem/LinksToItem';
import { breadcrumbTrail } from '../components/ContentForm/EditorBreadcrumbs';

export async function loader({
  request,
  params,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  const path = `/${params['*'] || ''}`;
  const content = context.get(ploneContentContext);
  const { data } = await context
    .get(ploneClientContext)
    .getRelations({ target: path });
  const breadcrumbs = content['@components']?.breadcrumbs;
  return {
    path,
    title: content.title,
    breadcrumbs: breadcrumbs && flattenToAppURL(breadcrumbs),
    relations: flattenToAppURL(data.relations),
    canManageSite: Boolean(
      content['@components']?.actions?.user?.some(
        (action: { id: string }) => action.id === 'plone_setup',
      ),
    ),
  };
}

export default function LinksToItemRoute() {
  const { path, title, breadcrumbs, relations, canManageSite } =
    useLoaderData<typeof loader>();
  const { t } = useTranslation();

  return (
    <>
      <Plug
        pluggable="toolbar-top"
        id="button-back"
        dependencies={[path] as any}
      >
        <Link aria-label={t('cmsui.linksToItem.back')} href={path}>
          <ArrowleftIcon />
        </Link>
      </Plug>
      {canManageSite && (
        <Plug pluggable="toolbar-top" id="button-relations">
          <Link
            aria-label={t('cmsui.linksToItem.relationsControlpanel')}
            href="/@@controlpanel/relations"
          >
            <SettingsIcon />
          </Link>
        </Plug>
      )}
      <main>
        <Container width="default" className="route-links-to-item px-4 py-8">
          <LinksToItem
            title={title}
            relations={relations}
            breadcrumbs={breadcrumbTrail(breadcrumbs, t('cmsui.editor.home'))}
          />
        </Container>
      </main>
    </>
  );
}
