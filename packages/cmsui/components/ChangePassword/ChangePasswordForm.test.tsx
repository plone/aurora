import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  ChangePasswordForm,
  type ChangePasswordResult,
} from './ChangePasswordForm';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const field = (name: RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const fields = () => [
  field(/currentPassword/),
  field(/newPassword/),
  field(/confirmPassword/),
];

/** Fills in the form, and shows the answer to it. */
function answer(result: ChangePasswordResult) {
  const onSubmit = vi.fn();
  const { rerender } = render(<ChangePasswordForm onSubmit={onSubmit} />);
  fields().forEach((input) =>
    fireEvent.change(input, { target: { value: 'password1' } }),
  );
  rerender(<ChangePasswordForm onSubmit={onSubmit} result={result} />);
}

describe('ChangePasswordForm', () => {
  it('tells password managers what each field is', () => {
    render(<ChangePasswordForm username="jane" onSubmit={vi.fn()} />);
    expect(fields().map((input) => input.autocomplete)).toEqual([
      'current-password',
      'new-password',
      'new-password',
    ]);
    expect(
      document.querySelector<HTMLInputElement>('[autocomplete=username]'),
    ).toHaveValue('jane');
  });

  it('shows a wrong password on its field, and empties only that one', () => {
    answer({ ok: false, errors: { old_password: { code: 'wrongPassword' } } });
    const [current, next, confirm] = fields();
    expect(current).toHaveFocus();
    expect(current).toHaveValue('');
    expect(current).toHaveAccessibleDescription(
      'cmsui.changePassword.errors.wrongPassword',
    );
    expect(next).toHaveValue('password1');
    expect(confirm).toHaveValue('password1');
  });

  it('shows the password policy on the new password', () => {
    answer({
      ok: false,
      errors: { new_password: { code: 'passwordRejected' } },
    });
    const [current, next, confirm] = fields();
    expect(next).toHaveFocus();
    expect(next).toHaveAccessibleDescription(
      /cmsui.auth.resetPassword.errors.passwordRejected/,
    );
    expect([current, next, confirm].map(({ value }) => value)).toEqual([
      'password1',
      '',
      '',
    ]);
  });

  it('keeps the form when the session has ended', () => {
    answer({ ok: false, code: 'sessionEnded' });
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(
      screen.getByRole('link', { name: 'cmsui.sessionEnded.login' }),
    ).toHaveAttribute('target', '_blank');
    fields().forEach((input) => expect(input).toHaveValue('password1'));
  });

  it('checks the fields before it sends them', () => {
    const onSubmit = vi.fn();
    render(<ChangePasswordForm onSubmit={onSubmit} />);
    const [current, next, confirm] = fields();
    fireEvent.change(confirm, { target: { value: 'password1' } });
    fireEvent.submit(current.form!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(current).toHaveFocus();
    expect(current).toHaveAccessibleDescription(/currentRequired/);
    expect(next).toHaveAccessibleDescription(/passwordTooShort/);
    expect(confirm).toHaveAccessibleDescription(/passwordsDoNotMatch/);

    fireEvent.change(current, { target: { value: 'password0' } });
    expect(current).not.toHaveAccessibleDescription();
    fireEvent.change(next, { target: { value: 'password1' } });
    fireEvent.submit(current.form!);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('confirms the change, and empties the form', () => {
    answer({ ok: true });
    expect(screen.getByRole('status')).toHaveTextContent(
      'cmsui.changePassword.success',
    );
    expect(screen.getByRole('status')).toHaveFocus();
    fields().forEach((input) => expect(input).toHaveValue(''));
  });
});
