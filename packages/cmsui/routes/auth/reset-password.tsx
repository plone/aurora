import { useEffect, useRef, useState } from 'react';
import {
  Form,
  useActionData,
  useLoaderData,
  useLocation,
  useParams,
  useSearchParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  RouterContextProvider,
  type MetaFunction,
} from 'react-router';
import {
  ploneClientContext,
  ploneContentContext,
} from '@plone/react-router/context';
import type { RootLoader } from '@plone/types';
import { redirectIfLoggedInLoader } from '@plone/react-router';
import { TextField, Link, Button } from '@plone/quanta';
import ArrowRightSVG from '@plone/icons/svg/arrow-right.svg?react';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/Login/AuthLayout';
import {
  MIN_PASSWORD_LENGTH,
  validateIdentifier,
  validatePassword,
  validatePasswordMatch,
  type ValidationFailure,
} from '../../helpers/authValidators';

export async function loader(args: LoaderFunctionArgs<RouterContextProvider>) {
  await redirectIfLoggedInLoader(args);
  const content = args.context.get(ploneContentContext);
  return { content };
}

export function headers() {
  return { 'Referrer-Policy': 'no-referrer' };
}

export const meta: MetaFunction<unknown, { root: RootLoader }> = ({
  matches,
}) => {
  const rootData = matches.find((match) => match.id === 'root')?.loaderData;
  const siteTitle = rootData?.site?.['plone.site_title'];
  return [
    {
      title: siteTitle ? `Reset password - ${siteTitle}` : 'Reset password',
    },
  ];
};

// Mirror of Plone's @controlpanels/security `use_email_as_login` setting.
// When false (Plone default), only the canonical username is accepted as the
// path segment in @users/{id}/reset-password.
// Flip to true if your Plone install enables email-as-login.
// TODO: Acquire setting from Plone directly.
const USE_EMAIL_AS_LOGIN = false;

type ResetPasswordMode = 'request' | 'set';

type ResetPasswordActionResult =
  | { ok: true; mode: ResetPasswordMode }
  | {
      ok: false;
      mode: ResetPasswordMode;
      code: string;
      params?: Record<string, number | string>;
    };

// plone.restapi answers 403 for an unknown or expired token, and 400 with the
// "Invalid password" type when the password policy rejects the new password.
function setPasswordFailure(error: any): NonNullable<ValidationFailure> {
  const status = Number(error?.status) || 500;
  if (status >= 500) return { code: 'serverError' };
  const ploneError = error?.data?.error;
  if (status === 400 && ploneError?.type === 'Invalid password') {
    return {
      code: 'passwordRejected',
      params: { message: String(ploneError.message ?? '') },
    };
  }
  return { code: 'setFailed' };
}

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>) {
  const cli = context.get(ploneClientContext);
  const formData = await request.formData();
  const mode: ResetPasswordMode =
    formData.get('mode') === 'set' ? 'set' : 'request';
  const id = String(formData.get('usernameOrEmail') || '').trim();

  const fail = (failure: NonNullable<ValidationFailure>) =>
    ({ ok: false, mode, ...failure }) satisfies ResetPasswordActionResult;

  // The link of Plone's email carries the login name of the account, which is
  // the email address on a site that uses it to sign in.
  const idError = validateIdentifier(id, {
    allowEmail: USE_EMAIL_AS_LOGIN || mode === 'set',
  });
  if (idError) return fail(idError);

  // The id becomes a path segment of @users/{id}/reset-password.
  const encodedId = encodeURIComponent(id);

  if (mode === 'set') {
    const reset_token = String(formData.get('token') || '');
    const new_password = String(formData.get('new_password') || '');
    const confirm = String(formData.get('confirm_password') || '');

    if (!reset_token) return fail({ code: 'setFailed' });
    const passwordError = validatePassword(new_password);
    if (passwordError) return fail(passwordError);
    const matchError = validatePasswordMatch(new_password, confirm);
    if (matchError) return fail(matchError);

    try {
      await cli.resetPasswordWithToken({
        id: encodedId,
        data: { reset_token, new_password },
      });
      return { ok: true, mode } satisfies ResetPasswordActionResult;
    } catch (error: any) {
      return fail(setPasswordFailure(error));
    }
  }

  try {
    await cli.resetPassword({ id: encodedId });
  } catch (error: any) {
    // Any 4xx is reported as success so the response does not reveal
    // whether an account exists.
    const status = Number(error?.status) || 500;
    if (status >= 500) return fail({ code: 'serverError' });
  }
  return { ok: true, mode } satisfies ResetPasswordActionResult;
}

export default function ResetPassword() {
  const { content } = useLoaderData<typeof loader>();
  const actionResult = useActionData<typeof action>() as
    ResetPasswordActionResult | undefined;
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();

  const token = params.token ?? '';
  const hasToken = token.length > 0;
  // Plone's reset email links to /passwordreset/<token>?userid=<id>.
  const userIdFromLink = searchParams.get('userid') ?? undefined;

  const [newPassword, setNewPassword] = useState('');

  const succeeded = actionResult?.ok === true;

  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (succeeded) successHeadingRef.current?.focus();
  }, [succeeded]);

  const translateFailure = (failure: NonNullable<ValidationFailure>) =>
    t(`cmsui.auth.resetPassword.errors.${failure.code}`, failure.params);

  // Server errors are plain markup, not field validity: React Aria would keep
  // a server-set invalid state as custom validity and block every resubmit.
  const formError =
    actionResult && !actionResult.ok ? translateFailure(actionResult) : null;

  const runValidator =
    (validator: (value: string) => ValidationFailure) =>
    (value: string): string | null => {
      const failure = validator(value);
      return failure ? translateFailure(failure) : null;
    };

  const identifierVariant = USE_EMAIL_AS_LOGIN ? 'WithEmail' : '';
  const identifierLabel = USE_EMAIL_AS_LOGIN
    ? t('cmsui.auth.usernameOrEmail')
    : t('cmsui.auth.username');

  if (succeeded) {
    const isRequest = actionResult.mode === 'request';
    const successTitle = isRequest
      ? t('cmsui.auth.resetPassword.requestSuccessTitle')
      : t('cmsui.auth.resetPassword.setSuccessTitle');
    const successBody = isRequest
      ? t(`cmsui.auth.resetPassword.requestSuccessBody${identifierVariant}`)
      : t('cmsui.auth.resetPassword.setSuccessBody');

    return (
      <AuthLayout content={content}>
        <div
          className={`
            flex flex-col items-center
            sm:mx-auto sm:w-full sm:max-w-md
          `}
          role="status"
          aria-live="polite"
        >
          <SlotRenderer
            name="loginLogo"
            content={content}
            location={location}
          />
          <h2
            ref={successHeadingRef}
            tabIndex={-1}
            className={`mt-6 text-center text-2xl leading-8 font-bold tracking-wide text-gray-900`}
          >
            {successTitle}
          </h2>
          <p className="mt-4 text-center text-sm text-quanta-iron">
            {successBody}
          </p>
          <div className="mt-6">
            <Link href="/login">{t('cmsui.auth.signIn')}</Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const heading = hasToken
    ? t('cmsui.auth.resetPassword.setTitle')
    : t('cmsui.auth.resetPassword.requestTitle');

  const description = hasToken
    ? t('cmsui.auth.resetPassword.setDescription')
    : t(`cmsui.auth.resetPassword.requestDescription${identifierVariant}`);

  return (
    <AuthLayout content={content}>
      <div
        className={`
          flex flex-col items-center
          sm:mx-auto sm:w-full sm:max-w-md
        `}
      >
        <SlotRenderer name="loginLogo" content={content} location={location} />
        <h2
          id="reset-password-header"
          className={`mt-6 text-center text-2xl leading-8 font-bold tracking-wide text-gray-900`}
        >
          {heading}
        </h2>
        <p className="mt-3 text-center text-sm text-quanta-iron">
          {description}
        </p>
      </div>
      <div className="mx-auto mt-11 w-full max-w-90">
        <div className="bg-quanta-air">
          <Form
            className="space-y-6"
            method="post"
            aria-labelledby="reset-password-header"
          >
            <input
              type="hidden"
              name="mode"
              value={hasToken ? 'set' : 'request'}
            />
            {hasToken && <input type="hidden" name="token" value={token} />}
            {formError && (
              <div
                role="alert"
                className={`rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800`}
              >
                {formError}
              </div>
            )}
            <TextField
              label={identifierLabel}
              name="usernameOrEmail"
              autoComplete="username"
              isRequired
              defaultValue={hasToken ? userIdFromLink : undefined}
              validate={runValidator((value) =>
                validateIdentifier(value, {
                  allowEmail: USE_EMAIL_AS_LOGIN || hasToken,
                }),
              )}
              description={
                hasToken
                  ? t(
                      `cmsui.auth.resetPassword.setIdentifierHint${identifierVariant}`,
                    )
                  : undefined
              }
            />
            {hasToken && (
              <>
                <TextField
                  label={t('cmsui.auth.resetPassword.newPassword')}
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  isRequired
                  minLength={MIN_PASSWORD_LENGTH}
                  value={newPassword}
                  onChange={setNewPassword}
                  validate={runValidator(validatePassword)}
                  description={t('cmsui.auth.resetPassword.passwordHint', {
                    min: MIN_PASSWORD_LENGTH,
                  })}
                />
                <TextField
                  label={t('cmsui.auth.resetPassword.confirmPassword')}
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  isRequired
                  validate={runValidator((value: string) =>
                    validatePasswordMatch(newPassword, value),
                  )}
                />
              </>
            )}
            <div
              className={
                hasToken
                  ? 'flex items-center justify-end'
                  : 'flex items-center justify-between'
              }
            >
              {!hasToken && <Link href="/login">{t('cmsui.auth.signIn')}</Link>}
              <Button
                variant="primary"
                accent
                size="L"
                type="submit"
                aria-label={
                  hasToken
                    ? t('cmsui.auth.resetPassword.setSubmit')
                    : t('cmsui.auth.resetPassword.requestSubmit')
                }
              >
                <ArrowRightSVG />
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </AuthLayout>
  );
}
