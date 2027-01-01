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
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import config from '@plone/registry';
import EditForm from '../components/EditForm/EditForm';
import {
  getServerConflictError,
  getServerValidationErrors,
} from '../components/Form/validation';
import { getServerRefusal, requireSessionToSave } from '../helpers/saveSession';
import {
  getInitialBlocksValue,
  getMainRegionValue,
  schemaHasBlocks,
} from '../components/BlockEditor/initialBlocks';

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);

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
  const ended = await requireSessionToSave(request, context);
  if (ended) return ended;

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
    // A refused write goes back to the form too, as a message.
    const conflict = getServerConflictError(error);
    if (conflict) return data({ error: conflict }, { status: 409 });
    const refusal = getServerRefusal(error);
    if (refusal) return refusal;
    throw error;
  }

  return redirect(path);
}

export default function Edit() {
  const data = useLoaderData<typeof loader>();
  // A form registered for the type replaces the default one.
  const Form =
    config.getComponent({
      name: 'EditForm',
      dependencies: [data.content['@type']],
    }).component ?? EditForm;
  return <Form {...data} />;
}
