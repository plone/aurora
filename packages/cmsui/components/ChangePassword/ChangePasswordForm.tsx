import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Link, TextField } from '@plone/quanta';
import {
  MIN_PASSWORD_LENGTH,
  PASSWORD_FIELDS,
  validatePasswordChange,
  type PasswordErrors,
  type PasswordField,
  type ValidationFailure,
} from '../../helpers/authValidators';

/**
 * The answer of the route's action. It never has the passwords. The codes are
 * keys of the `cmsui.changePassword.errors` messages, or of the ones shared
 * with the password reset.
 */
export type ChangePasswordResult =
  | { ok: true }
  | {
      ok: false;
      /** What is wrong in the fields. */
      errors?: PasswordErrors;
      /** Why the password can't be changed, whatever the fields hold. */
      code?: string;
    };

const SHARED_ERRORS = [
  'passwordTooShort',
  'passwordsDoNotMatch',
  'passwordRejected',
];

const EMPTY = { old_password: '', new_password: '', confirm_password: '' };

const getErrors = (result?: ChangePasswordResult) =>
  (result && !result.ok && result.errors) || {};

export function ChangePasswordForm({
  username,
  result,
  isPending,
  onSubmit,
}: {
  username?: string;
  result?: ChangePasswordResult;
  isPending?: boolean;
  onSubmit: (form: HTMLFormElement) => void;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState(getErrors(result));
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);

  const translateFailure = ({ code, params }: NonNullable<ValidationFailure>) =>
    t(
      `cmsui.${
        SHARED_ERRORS.includes(code) ? 'auth.resetPassword' : 'changePassword'
      }.errors.${code}`,
      params,
    );

  const showErrors = (found: PasswordErrors) => {
    setErrors(found);
    const first = PASSWORD_FIELDS.find((name) => found[name]);
    formRef.current
      ?.querySelector<HTMLInputElement>(`[name="${first}"]`)
      ?.focus();
  };

  useEffect(() => {
    if (!result) return;
    const found = getErrors(result);
    showErrors(found);
    if (result.ok) {
      setValues(EMPTY);
    } else if (found.old_password) {
      setValues((current) => ({ ...current, old_password: '' }));
    } else if (found.new_password || found.confirm_password) {
      setValues(({ old_password }) => ({ ...EMPTY, old_password }));
    }
    // There is a message when the answer isn't about the fields.
    messageRef.current?.focus();
  }, [result]);

  const passwordField = (name: PasswordField) => ({
    name,
    type: 'password' as const,
    isRequired: true,
    // Errors only change on submit and while typing. The browser's own
    // validation also changes them when a field loses the focus, which moves
    // the button away from under a click.
    validationBehavior: 'aria' as const,
    isInvalid: !!errors[name],
    errorMessage: errors[name] && translateFailure(errors[name]),
    autoComplete: name === 'old_password' ? 'current-password' : 'new-password',
    value: values[name],
    onChange: (value: string) => {
      setValues((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  return (
    <form
      ref={formRef}
      method="post"
      className="flex max-w-90 flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (isPending) return;
        const found = validatePasswordChange(values);
        if (found) showErrors(found);
        else onSubmit(event.currentTarget);
      }}
    >
      {result && (result.ok || result.code) && (
        <p
          ref={messageRef}
          tabIndex={-1}
          role={result.ok ? 'status' : 'alert'}
          className={
            result.ok
              ? 'rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800'
              : 'rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800'
          }
        >
          {result.ok
            ? t('cmsui.changePassword.success')
            : translateFailure({ code: result.code! })}
          {!result.ok && result.code === 'sessionEnded' && (
            <>
              {' '}
              <a
                className="underline"
                href="/login"
                target="_blank"
                rel="noreferrer"
              >
                {t('cmsui.sessionEnded.login')}
              </a>
            </>
          )}
        </p>
      )}
      <p>{t('cmsui.changePassword.description')}</p>
      {/* Tells password managers which account the new password is for. */}
      <input
        type="text"
        autoComplete="username"
        value={username ?? ''}
        readOnly
        hidden
      />
      <TextField
        {...passwordField('old_password')}
        label={t('cmsui.changePassword.currentPassword')}
      />
      <TextField
        {...passwordField('new_password')}
        label={t('cmsui.auth.resetPassword.newPassword')}
        description={t('cmsui.auth.resetPassword.passwordHint', {
          min: MIN_PASSWORD_LENGTH,
        })}
      />
      <TextField
        {...passwordField('confirm_password')}
        label={t('cmsui.auth.resetPassword.confirmPassword')}
      />
      <div className="flex items-center gap-4">
        <Button type="submit" variant="primary" accent isPending={isPending}>
          {t('cmsui.changePassword.submit')}
        </Button>
        <Link href="/">{t('cmsui.cancel')}</Link>
      </div>
    </form>
  );
}
