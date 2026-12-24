import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import LoginActions from './LoginActions';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderActions(user?: { id: string }[]) {
  const content = { '@components': user ? { actions: { user } } : {} } as any;
  render(
    <MemoryRouter>
      <LoginActions content={content} location={{} as any} />
    </MemoryRouter>,
  );
}

vi.mock('@plone/icons/svg/arrow-right.svg?react', () => ({
  default: () => null,
}));

describe('LoginActions', () => {
  const signUp = () =>
    screen.queryByRole('link', { name: 'cmsui.auth.signUp' });

  it('links to the registration while visitors can register', () => {
    renderActions([{ id: 'login' }, { id: 'join' }]);
    expect(signUp()).toHaveAttribute('href', '/register');
  });

  it('has no link while they cannot', () => {
    renderActions([{ id: 'login' }]);
    expect(signUp()).toBeNull();
  });

  it('keeps the link when the backend sends no actions', () => {
    renderActions();
    expect(signUp()).toBeInTheDocument();
  });
});
