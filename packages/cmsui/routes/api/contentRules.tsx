import {
  data,
  RouterContextProvider,
  type ActionFunctionArgs,
} from 'react-router';
import { ploneClientContext } from '@plone/react-router/context';
import { requireAuthCookie } from '@plone/react-router';
import {
  createRestApiContentRulesDriver,
  errorMessage,
} from '@plone/controlpanels';
import { restApiRequest } from '../../helpers/contentTypesBackend';
import { parseContentRulesCall } from '../../helpers/contentRulesCalls';

const json = (body: unknown, status = 200) =>
  data(body ?? null, {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/**
 * The content rules control panel's data, for the Aurora driver.
 *
 * `POST /@content-rules` with `{ method, args }` calls a method of
 * `@plone/controlpanels`' plone.restapi driver on the server, with the
 * user's credentials. Only the methods in `contentRulesCalls` can be called,
 * and plone.restapi checks the user's permissions.
 */
export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  await requireAuthCookie(request);
  if (request.method !== 'POST') {
    return json({ message: 'Method not allowed' }, 405);
  }
  const call = parseContentRulesCall(await request.json().catch(() => null));
  if (!call) return json({ message: 'Invalid call' }, 400);

  const driver = createRestApiContentRulesDriver(
    restApiRequest(context.get(ploneClientContext)),
  );
  const method = driver[call.method] as (...args: unknown[]) => unknown;
  try {
    return json(await method(...call.args));
  } catch (error) {
    return json(
      { message: errorMessage(error, 'The content rules service failed') },
      Number((error as { status?: number })?.status) || 500,
    );
  }
}
