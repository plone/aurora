import { flattenToAppURL } from '@plone/helpers';
import { requireAuthCookie } from '@plone/react-router';
import type { Content } from '@plone/types';
import {
  data,
  redirect,
  useLoaderData,
  useLocation,
  useParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import ContentForm from '../components/ContentForm/ContentForm';
import { breadcrumbTrail } from '../components/ContentForm/EditorBreadcrumbs';
import { getServerValidationErrors } from '../components/Form/validation';
import {
  getInitialBlocksValue,
  schemaHasBlocks,
} from '../components/BlockEditor/initialBlocks';

export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const path = `/${params['*'] || ''}`;
  const cli = context.get(ploneClientContext);
  const query = Object.fromEntries(new URL(request.url).searchParams.entries());

  if (!query.type) {
    // TODO warn about the problem? Or maybe return error 400?
    throw redirect(path);
  }

  const { data: schema } = await cli.getType({ type: query.type });
  // The container's trail: the new item goes at its end.
  const container = context.get(ploneContentContext);
  const breadcrumbs = container?.['@components']?.breadcrumbs;
  const initialBlocks = schemaHasBlocks(schema)
    ? getInitialBlocksValue({ type: query.type, schema })
    : undefined;

  return data(
    flattenToAppURL({ schema, type: query.type, breadcrumbs, initialBlocks }),
  );
}

export async function action({
  params,
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const cli = context.get(ploneClientContext);

  const path = `/${params['*'] || ''}`;
  const formData = await request.json();

  let createdContent;
  try {
    createdContent = await cli.createContent({
      path,
      data: formData,
    });
  } catch (error) {
    // Validation errors go back to the form, on their fields.
    const errors = getServerValidationErrors(error);
    if (errors) return data({ errors }, { status: 400 });
    throw error;
  }

  const isRoot = /\/$/.test(path);
  const redir = `${isRoot ? path : `${path}/`}${createdContent.data.id}`;
  return redirect(redir);
}

export default function Add() {
  const { schema, type, breadcrumbs, initialBlocks } =
    useLoaderData<typeof loader>();
  const { t } = useTranslation();
  const location = useLocation();
  const params = useParams();

  // A type without blocks gets no blocks fields.
  const emptyContent = {
    '@type': type,
    title: '',
    ...(schemaHasBlocks(schema)
      ? { blocks: {}, blocks_layout: { items: [] } }
      : {}),
  } as unknown as Content;

  return (
    <ContentForm
      // Remount the form, and with it its store, when adding in another
      // container or another type.
      key={`${location.pathname}${location.search}`}
      content={emptyContent}
      path={`/${params['*'] || ''}`}
      schema={schema}
      breadcrumbs={[
        ...breadcrumbTrail(breadcrumbs, t('cmsui.editor.home')),
        { '@id': '', title: t('cmsui.editor.newItem', { type: schema.title }) },
      ]}
      submitMethod="post"
      initialBlocks={initialBlocks}
    />
  );
}
