import { useEffect, useRef, useState } from 'react';
import {
  Form,
  useActionData,
  useLoaderData,
  useLocation,
  useNavigation,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  RouterContextProvider,
  type MetaFunction,
} from 'react-router';
import {
  ploneClientContext,
  ploneContentContext,
  ploneSiteContext,
} from '@plone/react-router/context';
import type { RootLoader } from '@plone/types';
import type PloneClient from '@plone/client';
import { apiRequest } from '@plone/client';
import { redirectIfLoggedInLoader } from '@plone/react-router';
import { Button, Link, TextField } from '@plone/quanta';
import ArrowRightSVG from '@plone/icons/svg/arrow-right.svg?react';
import SlotRenderer from '@plone/layout/slots/SlotRenderer';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/Login/AuthLayout';
import {
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validateIdentifier,
  validatePassword,
  validatePasswordMatch,
  type ValidationFailure,
} from '../../helpers/authValidators';

/** What the site asks from a visitor who creates an account. */
type Registration = {
  /** Whether visitors can create an account at all. */
  open: boolean;
  /** Whether they choose a username. If not, they sign in with their email. */
  username: boolean;
  /** Whether they choose a password. If not, Plone emails a link to set it. */
  password: boolean;
};

const CLOSED: Registration = { open: false, username: false, password: false };

const isForbidden = (error: any) =>
  error?.status === 401 || error?.status === 403;

/**
 * Asks Plone what a new account needs. The security settings that decide it
 * are only readable by managers, and `@userschema/registration` ignores them.
 * But Plone checks a new user before creating it, and answers with every
 * required field that is missing, so an empty one never creates anything.
 */
async function getRegistration(cli: PloneClient): Promise<Registration> {
  try {
    await apiRequest('post', '/@users', { config: cli.config, data: {} });
  } catch (error: any) {
    if (isForbidden(error)) return CLOSED;
    const errors = error?.data?.error?.errors;
    if (error?.status === 400 && Array.isArray(errors)) {
      const requires = (field: string) =>
        errors.some((item) => item?.field === field);
      return {
        open: true,
        username: requires('username'),
        password: requires('password'),
      };
    }
    throw new Response('Registration is not available', { status: 502 });
  }
  return CLOSED;
}

export async function loader(args: LoaderFunctionArgs<RouterContextProvider>) {
  await redirectIfLoggedInLoader(args);

  const { context } = args;
  const site = context.get(ploneSiteContext);

  return {
    content: context.get(ploneContentContext),
    siteTitle: site['plone.site_title'],
    siteLogo: site['plone.site_logo'],
    registration: await getRegistration(context.get(ploneClientContext)),
  };
}

export const meta: MetaFunction<unknown, { root: RootLoader }> = ({
  matches,
}) => {
  const rootData = matches.find((match) => match.id === 'root')?.loaderData;
  const siteTitle = rootData?.site?.['plone.site_title'];
  return [{ title: siteTitle ? `Register - ${siteTitle}` : 'Register' }];
};

type RegisterActionResult =
  | { ok: true; password: boolean }
  | {
      ok: false;
      code: string;
      params?: Record<string, number | string>;
      /** Plone's own explanation, already translated. */
      message?: string;
    };

export async function action({
  request,
  context,
}: ActionFunctionArgs<RouterContextProvider>): Promise<RegisterActionResult> {
  const formData = await request.formData();
  const read = (name: string) => String(formData.get(name) ?? '');

  const fullname = read('fullname').trim();
  const email = read('email').trim();
  // The form only has these fields when the site asks for them.
  const username = formData.has('username')
    ? read('username').trim()
    : undefined;
  const password = formData.has('password') ? read('password') : undefined;

  const failure =
    (username !== undefined && validateIdentifier(username)) ||
    validateEmail(email) ||
    (password !== undefined &&
      (validatePassword(password) ||
        validatePasswordMatch(password, read('confirm_password'))));
  if (failure) return { ok: false, ...failure };

  try {
    await context.get(ploneClientContext).createUser({
      data: {
        fullname,
        email,
        ...(username !== undefined && { username }),
        ...(password !== undefined
          ? { password }
          : { sendPasswordReset: true }),
      },
    });
    return { ok: true, password: password !== undefined };
  } catch (error: any) {
    if (isForbidden(error)) return { ok: false, code: 'closed' };
    const message = error?.data?.error?.message;
    return error?.status === 400 && message
      ? { ok: false, code: 'rejected', message }
      : { ok: false, code: 'serverError' };
  }
}

export default function Register() {
  const { content, siteTitle, registration } = useLoaderData<typeof loader>();
  const actionResult = useActionData<typeof action>();
  const location = useLocation();
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [password, setPassword] = useState('');

  const succeeded = actionResult?.ok === true;
  const closed =
    !registration.open ||
    (actionResult?.ok === false && actionResult.code === 'closed');

  const messageHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (succeeded) messageHeadingRef.current?.focus();
  }, [succeeded]);

  const translateFailure = (failure: NonNullable<ValidationFailure>) =>
    t(`cmsui.auth.resetPassword.errors.${failure.code}`, failure.params);

  const runValidator =
    (validator: (value: string) => ValidationFailure) =>
    (value: string): string | null => {
      const failure = validator(value);
      return failure ? translateFailure(failure) : null;
    };

  const logo = (
    <SlotRenderer name="loginLogo" content={content} location={location} />
  );

  if (succeeded || closed) {
    const title = succeeded
      ? t('cmsui.auth.register.successTitle')
      : t('cmsui.auth.register.closedTitle');
    const passwordBody =
      succeeded && actionResult.password
        ? t('cmsui.auth.register.successBodyPassword')
        : t('cmsui.auth.register.successBodyLink');

    return (
      <AuthLayout content={content}>
        <div
          className={`
            flex flex-col items-center
            sm:mx-auto sm:w-full sm:max-w-md
          `}
          role={succeeded ? 'status' : undefined}
        >
          {logo}
          <h2
            ref={messageHeadingRef}
            tabIndex={-1}
            className="mt-6 text-center text-2xl leading-8 font-bold tracking-wide text-gray-900"
          >
            {title}
          </h2>
          <p className="mt-4 text-center text-sm text-quanta-iron">
            {succeeded ? passwordBody : t('cmsui.auth.register.closedBody')}
          </p>
          <div className="mt-6">
            <Link href="/login">{t('cmsui.auth.signIn')}</Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // Server errors are plain markup, not field validity: React Aria would keep
  // a server-set invalid state as custom validity and block every resubmit.
  const formError =
    actionResult?.ok === false
      ? (actionResult.message ?? translateFailure(actionResult))
      : null;

  const emailHint = [
    !registration.username && t('cmsui.auth.register.emailIsLoginName'),
    !registration.password && t('cmsui.auth.register.emailGetsLink'),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <AuthLayout content={content}>
      <div
        className={`
          flex flex-col items-center
          sm:mx-auto sm:w-full sm:max-w-md
        `}
      >
        {logo}
        <h2
          id="register-header"
          className="mt-6 text-center text-2xl leading-8 font-bold tracking-wide text-gray-900"
        >
          {t('cmsui.auth.register.title', {
            site: siteTitle || 'Aurora',
            interpolation: { escapeValue: false },
          })}
        </h2>
      </div>
      <div className="mx-auto mt-11 w-full max-w-90">
        <Form
          className="space-y-6"
          method="post"
          aria-labelledby="register-header"
        >
          {formError && (
            <p role="alert" className="text-sm text-quanta-candy">
              {formError}
            </p>
          )}
          <TextField
            label={t('cmsui.auth.register.fullname')}
            name="fullname"
            autoComplete="name"
            isRequired
          />
          {registration.username && (
            <TextField
              label={t('cmsui.auth.register.username')}
              name="username"
              autoComplete="username"
              isRequired
              validate={runValidator((value) => validateIdentifier(value))}
              description={t('cmsui.auth.register.usernameHint')}
            />
          )}
          <TextField
            label={t('cmsui.auth.register.email')}
            name="email"
            type="email"
            autoComplete="email"
            isRequired
            validate={runValidator(validateEmail)}
            description={emailHint || undefined}
          />
          {registration.password && (
            <>
              <TextField
                label={t('cmsui.auth.register.password')}
                name="password"
                type="password"
                autoComplete="new-password"
                isRequired
                value={password}
                onChange={setPassword}
                validate={runValidator(validatePassword)}
                description={t('cmsui.auth.resetPassword.passwordHint', {
                  min: MIN_PASSWORD_LENGTH,
                })}
              />
              <TextField
                label={t('cmsui.auth.register.confirmPassword')}
                name="confirm_password"
                type="password"
                autoComplete="new-password"
                isRequired
                validate={runValidator((value) =>
                  validatePasswordMatch(password, value),
                )}
              />
            </>
          )}
          <div className="flex items-center justify-between">
            <Link href="/login">{t('cmsui.auth.signIn')}</Link>
            <Button
              variant="primary"
              accent
              size="L"
              type="submit"
              isPending={navigation.state === 'submitting'}
              aria-label={t('cmsui.auth.register.submit')}
            >
              <ArrowRightSVG />
            </Button>
          </div>
        </Form>
      </div>
    </AuthLayout>
  );
}
