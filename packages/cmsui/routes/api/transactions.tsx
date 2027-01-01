import {
  data,
  RouterContextProvider,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import { createRestApiUndoDriver, errorMessage } from '@plone/controlpanels';
import { restApiRequest } from '../../helpers/restApiBackend';

const json = (body: unknown, status = 200) =>
  data(body ?? null, {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const failure = (error: unknown, fallback: string) =>
  json(
    { message: errorMessage(error, fallback) },
    Number((error as { status?: number })?.status) || 500,
  );

const undoDriver = (context: RouterContextProvider) =>
  createRestApiUndoDriver(restApiRequest(context.get(ploneClientContext)));

/**
 * The Undo control panel's data, for the Aurora driver. It calls
 * `@plone/controlpanels`' plone.restapi driver on the server.
 *
 * - `GET /@transactions`: the transactions (`listTransactions`)
 */
export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  try {
    return json(await undoDriver(context).listTransactions());
  } catch (error) {
    return failure(error, "The transactions couldn't be loaded");
  }
}

/**
 * - `PATCH /@transactions` with `{ ids }`: undoes them (`undoTransactions`)
 */
export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request, context);
  if (request.method !== 'PATCH') {
    return json({ message: 'Method not allowed' }, 405);
  }
  const body = (await request.json().catch(() => null)) as {
    ids?: unknown;
  } | null;
  const ids = Array.isArray(body?.ids)
    ? body.ids.filter((id): id is string => typeof id === 'string' && !!id)
    : [];
  if (ids.length === 0) {
    return json({ message: 'No transactions to undo' }, 400);
  }
  try {
    await undoDriver(context).undoTransactions(ids);
    return json({ ids });
  } catch (error) {
    return failure(error, "The transactions couldn't be undone");
  }
}
