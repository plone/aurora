import {
  data,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
  useSubmit,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  RouterContextProvider,
} from 'react-router';
import { getAuthFromRequest } from '@plone/react-router';
import {
  ploneAuthRefusedContext,
  ploneClientContext,
  ploneUserContext,
} from '@plone/react-router/context';
import { Container } from '@plone/quanta';
import type { User } from '@plone/types';
import { useTranslation } from 'react-i18next';
import {
  ChangePasswordForm,
  type ChangePasswordResult,
} from '../components/ChangePassword/ChangePasswordForm';
import { validatePasswordChange } from '../helpers/authValidators';
import { isSameOrigin } from '../helpers/sameOrigin';
import { requireSessionToSave } from '../helpers/saveSession';

const PATH = '/@@change-password';

// The component renders the document title, translated.
export const meta = () => [];

/**
 * Whether the site itself has the user's account. Plone finds the user of a
 * folder above the site, such as the `admin` of Zope, but not their groups, and
 * it can't change their password from the site. It doesn't tell about the other
 * accounts that it can't change, such as the ones of a login service.
 */
const hasAccountInSite = (user: User) => 'groups' in user;

export async function loader({
  request,
  context,
}: LoaderFunctionArgs<RouterContextProvider>) {
  const token = await getAuthFromRequest(request);
  if (!token || context.get(ploneAuthRefusedContext)) {
    throw redirect(`/login?return_url=${encodeURIComponent(PATH)}`);
  }
  const user = context.get(ploneUserContext);
  if (!user) throw data('User not found', { status: 401 });
  return { username: user.username, canChange: hasAccountInSite(user) };
}

type Failure = Extract<ChangePasswordResult, { ok: false }>;

/** What went wrong, from the answer of Plone. */
function getFailure(error: unknown): Failure {
  const { status, data: body } = (error ?? {}) as {
    status?: number;
    data?: { message?: unknown; error?: { type?: string; message?: unknown } };
  };
  if (status === 401) return { ok: false, code: 'sessionEnded' };
  // Plone also answers 403 to a wrong password: only the type tells.
  if (status === 403) {
    return body?.error?.type === 'Wrong password'
      ? { ok: false, errors: { old_password: { code: 'wrongPassword' } } }
      : { ok: false, code: 'notAllowed' };
  }
  const message = body?.message ?? body?.error?.message;
  if (status === 400 && typeof message === 'string' && message.trim()) {
    return {
      ok: false,
      errors: {
        new_password: { code: 'passwordRejected', params: { message } },
      },
    };
  }
  return { ok: false, code: 'failed' };
}

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  if (!isSameOrigin(request)) throw data('Forbidden', { status: 403 });

  const fail = (failure: Omit<Failure, 'ok'>, status = 400) =>
    data<ChangePasswordResult>({ ok: false, ...failure }, { status });

  if (await requireSessionToSave(request, context)) {
    return fail({ code: 'sessionEnded' }, 401);
  }
  // The account is always the one of the session, never one that the form names.
  const user = context.get(ploneUserContext);
  if (!user) return fail({ code: 'failed' }, 502);
  if (!hasAccountInSite(user)) return fail({ code: 'otherAccount' }, 403);

  const formData = await request.formData();
  const field = (name: string) => String(formData.get(name) ?? '');
  const old_password = field('old_password');
  const new_password = field('new_password');
  const errors = validatePasswordChange({
    old_password,
    new_password,
    confirm_password: field('confirm_password'),
  });
  if (errors) return fail({ errors });

  try {
    await context.get(ploneClientContext).updatePassword({
      id: encodeURIComponent(user.id),
      data: { old_password, new_password },
    });
  } catch (error) {
    const failure = getFailure(error);
    return fail(failure, failure.code === 'sessionEnded' ? 401 : 400);
  }
  return data<ChangePasswordResult>({ ok: true });
}

export default function ChangePassword() {
  const { username, canChange } = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const submit = useSubmit();
  const navigation = useNavigation();
  const { t } = useTranslation();

  return (
    <main>
      <title>{t('cmsui.changePassword.title')}</title>
      <Container width="default" className="p-4">
        <h1 className="mb-4 text-2xl font-bold">
          {t('cmsui.changePassword.title')}
        </h1>
        {canChange ? (
          <ChangePasswordForm
            username={username}
            result={result}
            isPending={navigation.formMethod === 'POST'}
            onSubmit={(form) => submit(form, { preventScrollReset: true })}
          />
        ) : (
          <p>{t('cmsui.changePassword.errors.otherAccount')}</p>
        )}
      </Container>
    </main>
  );
}
