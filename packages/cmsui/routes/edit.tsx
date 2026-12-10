import { flattenToAppURL } from '@plone/helpers';
import { canEdit } from '@plone/layout/helpers';
import { requireAuthCookie } from '@plone/react-router';
import {
  data,
  redirect,
  RouterContextProvider,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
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
  getMainRegionValue,
  schemaHasBlocks,
} from '../components/BlockEditor/initialBlocks';

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);

  const cli = context.get(ploneClientContext);
  const content = context.get(ploneContentContext);
  // Like Volto, the view needs the `edit` action, which Plone gives to users
  // who can modify the item.
  if (!canEdit(content)) {
    throw data('Unauthorized', { status: 401 });
  }

  const { data: schema } = await cli.getType({ type: content['@type'] });
  // An item without a document starts like a new one. A type without blocks
  // has no blocks editor to start.
  const initialBlocks =
    !schemaHasBlocks(schema) || getMainRegionValue(content)
      ? undefined
      : getInitialBlocksValue({
          type: content['@type'],
          schema,
          title: content.title,
        });

  return data(flattenToAppURL({ content, schema, initialBlocks }));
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

  try {
    await cli.updateContent({
      path,
      data: formData,
    });
  } catch (error) {
    // Validation errors go back to the form, on their fields.
    const errors = getServerValidationErrors(error);
    if (errors) return data({ errors }, { status: 400 });
    throw error;
  }

  return redirect(path);
}

export default function Edit() {
  const { content, schema, initialBlocks } = useLoaderData<typeof loader>();
  const { t } = useTranslation();

  return (
    <ContentForm
      // Remount the form, and with it its store, when editing another item.
      key={content['@id']}
      content={content}
      path={content['@id']}
      schema={schema}
      breadcrumbs={breadcrumbTrail(
        content['@components']?.breadcrumbs,
        t('cmsui.editor.home'),
      )}
      submitMethod="patch"
      initialBlocks={initialBlocks}
    />
  );
}
