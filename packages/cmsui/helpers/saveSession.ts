import { data, type RouterContextProvider } from 'react-router';
import { hasOpenSession } from '@plone/react-router';
import { ploneAuthRefusedContext } from '@plone/react-router/context';

/**
 * The answer of a content form's action when nobody is logged in any more.
 * The form shows it and keeps what it holds, where a redirect to the login
 * page would discard it.
 */
const sessionEnded = () => data({ sessionEnded: true }, { status: 401 });

/**
 * `sessionEnded` when the request comes without a session that is open, or the
 * backend refused its token.
 */
export async function requireSessionToSave(
  request: Request,
  context: Readonly<RouterContextProvider>,
) {
  return (await hasOpenSession(request)) &&
    !context.get(ploneAuthRefusedContext)
    ? undefined
    : sessionEnded();
}

/**
 * The answer to a write that the backend refused as not allowed. Plone answers
 * the same to a user without the permission as to a token that it no longer
 * accepts.
 */
export function getServerRefusal(error: unknown) {
  const { status, data: body } = (error ?? {}) as {
    status?: number;
    data?: { message?: unknown };
  };
  if (status !== 401 && status !== 403) return undefined;
  const message = body?.message;
  return data(
    {
      error:
        typeof message === 'string' && message.trim() !== ''
          ? message
          : 'You are not authorized to save this content',
    },
    { status },
  );
}
