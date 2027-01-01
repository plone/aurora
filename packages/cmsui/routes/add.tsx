import { flattenToAppURL } from '@plone/helpers';
import { requireAuthCookie } from '@plone/react-router';
import {
  data,
  redirect,
  useLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  type RouterContextProvider,
} from 'react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import config from '@plone/registry';
import AddForm from '../components/AddForm/AddForm';
import {
  getServerConflictError,
  getServerValidationErrors,
} from '../components/Form/validation';
import { getServerRefusal, requireSessionToSave } from '../helpers/saveSession';
import {
  getInitialBlocksValue,
  schemaHasBlocks,
} from '../components/BlockEditor/initialBlocks';

export async function loader({
  params,
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);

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
  const initialBlocksFocus = config.blocks.initialBlocksFocus?.[query.type];

  return data(
    flattenToAppURL({
      schema,
      type: query.type,
      path,
      breadcrumbs,
      initialBlocks,
      initialBlocksFocus,
    }),
  );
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
    // A refused write goes back to the form too, as a message.
    const conflict = getServerConflictError(error);
    if (conflict) return data({ error: conflict }, { status: 409 });
    const refusal = getServerRefusal(error);
    if (refusal) return refusal;
    throw error;
  }

  const isRoot = /\/$/.test(path);
  const redir = `${isRoot ? path : `${path}/`}${createdContent.data.id}`;
  return redirect(redir);
}

export default function Add() {
  const data = useLoaderData<typeof loader>();
  // A form registered for the type replaces the default one.
  const Form =
    config.getComponent({ name: 'AddForm', dependencies: [data.type] })
      .component ?? AddForm;
  return <Form {...data} />;
}
