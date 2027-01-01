import { flattenToAppURL } from '@plone/helpers';
import {
  canEdit,
  getLockHolder,
  getOwnLockToken,
  isLockedError,
} from '@plone/layout/helpers';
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
  ploneUserContext,
} from '@plone/react-router/context';
import type { Content } from '@plone/types';
import config from '@plone/registry';
import ContentLock from '../components/ContentLock/ContentLock';
import EditForm from '../components/EditForm/EditForm';
import {
  getServerConflictError,
  getServerValidationErrors,
} from '../components/Form/validation';
import {
  describeConflict,
  overwritesChanges,
  splitOriginal,
} from '../helpers/saveConflict';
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

  return data({
    ...flattenToAppURL({ content, schema, initialBlocks }),
    lockHolder: getLockHolder(content.lock, context.get(ploneUserContext)?.id),
  });
}

/**
 * The item as it is now. The middleware has no content for a user who can't see
 * the item any more: Plone refuses the change, and the form says so.
 */
function getCurrentContent(
  context: Readonly<RouterContextProvider>,
): Content | undefined {
  try {
    return context.get(ploneContentContext);
  } catch {
    return undefined;
  }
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
  const { changes, original } = splitOriginal(await request.json());
  const content = getCurrentContent(context);
  const userId = content && context.get(ploneUserContext)?.id;

  // While someone else has the lock, Plone refuses the change anyway.
  if (
    content &&
    original &&
    !getLockHolder(content.lock, userId) &&
    overwritesChanges(changes, original, content)
  ) {
    return data(
      { changed: await describeConflict(cli, path, original.modified) },
      { status: 409 },
    );
  }

  try {
    await cli.updateContent({
      path,
      data: changes,
      // The editor locks the item (see `ContentLock`), and Plone refuses to
      // change a locked item without the token, also to who locked it.
      locktoken: getOwnLockToken(content?.lock, userId),
    });
  } catch (error) {
    // Validation errors go back to the form, on their fields.
    const errors = getServerValidationErrors(error);
    if (errors) return data({ errors }, { status: 400 });
    // Someone else has the lock: the form says so, and keeps its values.
    if (isLockedError(error)) return data({ locked: true }, { status: 423 });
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
  const { lockHolder, ...data } = useLoaderData<typeof loader>();
  // A form registered for the type replaces the default one.
  const Form =
    config.getComponent({
      name: 'EditForm',
      dependencies: [data.content['@type']],
    }).component ?? EditForm;
  const path = data.content['@id'];
  return (
    <ContentLock
      key={path}
      path={path}
      title={data.content.title}
      // Plone leaves the lock of a type without the locking behavior empty.
      lockable={data.content.lock?.locked !== undefined}
      holder={lockHolder}
    >
      <Form {...data} />
    </ContentLock>
  );
}
