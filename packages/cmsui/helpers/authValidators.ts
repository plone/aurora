// TODO: Acquire the real password policy (length/complexity) from the Plone.
// REST API instead of hard-coding it. Plone remains the authoritative check.
export const MIN_PASSWORD_LENGTH = 8;
const USERNAME_MIN_LENGTH = 2;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** `code` is a key of the `cmsui.auth.resetPassword.errors` messages. */
export type ValidationFailure = {
  code: string;
  params?: Record<string, number | string>;
} | null;

/**
 * Checks what a user signs in with. `allowEmail` also accepts an email
 * address, for the sites that use it as the login name.
 */
export function validateIdentifier(
  value: string,
  { allowEmail = false }: { allowEmail?: boolean } = {},
): ValidationFailure {
  const v = value.trim();
  if (!v) return { code: 'identifierRequired' };
  if (v.includes('@')) {
    if (!allowEmail) return { code: 'usernameNoEmail' };
    return validateEmail(v);
  }
  if (v.length < USERNAME_MIN_LENGTH) {
    return { code: 'usernameTooShort', params: { min: USERNAME_MIN_LENGTH } };
  }
  if (/\s/.test(v)) return { code: 'usernameNoSpaces' };
  return null;
}

export function validateEmail(value: string): ValidationFailure {
  return EMAIL_RE.test(value.trim()) ? null : { code: 'invalidEmail' };
}

export function validatePassword(value: string): ValidationFailure {
  if (value.length < MIN_PASSWORD_LENGTH) {
    return { code: 'passwordTooShort', params: { min: MIN_PASSWORD_LENGTH } };
  }
  return null;
}

export function validatePasswordMatch(
  password: string,
  confirm: string,
): ValidationFailure {
  if (password !== confirm) return { code: 'passwordsDoNotMatch' };
  return null;
}

/** The fields of the form that changes a password, in their order. */
export const PASSWORD_FIELDS = [
  'old_password',
  'new_password',
  'confirm_password',
] as const;
export type PasswordField = (typeof PASSWORD_FIELDS)[number];
export type PasswordErrors = Partial<
  Record<PasswordField, NonNullable<ValidationFailure>>
>;

/** What is wrong in the form that changes a password, by field. */
export function validatePasswordChange(
  values: Record<PasswordField, string>,
): PasswordErrors | undefined {
  const failures = {
    old_password: values.old_password ? null : { code: 'currentRequired' },
    new_password: validatePassword(values.new_password),
    confirm_password: validatePasswordMatch(
      values.new_password,
      values.confirm_password,
    ),
  };
  const errors = Object.entries(failures).filter(([, failure]) => failure);
  return errors.length > 0 ? Object.fromEntries(errors) : undefined;
}
