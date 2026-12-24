import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AliasModal } from './AliasModal';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';

i18next.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  resources: { en: { common } },
  initAsync: false,
});

window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
  matches: false,
  media: query,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  addListener: vi.fn(),
  removeListener: vi.fn(),
  onchange: null,
  dispatchEvent: vi.fn(),
}));

describe('AliasModal', () => {
  it('adds an alias', () => {
    const onSubmit = vi.fn();
    render(<AliasModal isOpen onOpenChange={vi.fn()} onSubmit={onSubmit} />);

    expect(
      screen.getByRole('heading', { name: 'Add alternative URL' }),
    ).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Alternative URL path' }),
      { target: { value: '/old' } },
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Target path' }), {
      target: { value: '/new' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ path: '/old', target: '/new' });
  });

  it('edits an alias', () => {
    const onSubmit = vi.fn();
    render(
      <AliasModal
        isOpen
        onOpenChange={vi.fn()}
        alias={{ path: '/old', target: '/new' }}
        onSubmit={onSubmit}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Edit alternative URL' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Alternative URL path' }),
    ).toHaveValue('/old');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ path: '/old', target: '/new' });
  });

  it('does not save a path without a slash', () => {
    const onSubmit = vi.fn();
    render(
      <AliasModal
        isOpen
        onOpenChange={vi.fn()}
        alias={{ path: 'old', target: '/new' }}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('accepts a full URL as the target', () => {
    const onSubmit = vi.fn();
    render(
      <AliasModal
        isOpen
        onOpenChange={vi.fn()}
        alias={{ path: '/old', target: 'https://plone.org' }}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({
      path: '/old',
      target: 'https://plone.org',
    });
  });

  it('shows the error of the backend', () => {
    render(
      <AliasModal
        isOpen
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        error="The provided target object does not exist."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The provided target object does not exist.',
    );
  });
});
