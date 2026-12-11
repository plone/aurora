import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { UploadAliasesModal } from './UploadAliasesModal';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from '../../locales/en/common.json';

i18next.use(initReactI18next).init({
  lng: 'en',
  defaultNS: 'common',
  ns: ['common'],
  resources: { en: { common } },
  interpolation: { escapeValue: false },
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

describe('UploadAliasesModal', () => {
  it('uploads the chosen CSV file', () => {
    const onUpload = vi.fn();
    render(
      <UploadAliasesModal isOpen onOpenChange={vi.fn()} onUpload={onUpload} />,
    );
    const upload = screen.getByRole('button', { name: 'Upload' });
    expect(upload).toBeDisabled();

    const file = new File(['/old,/new\n'], 'aliases.csv', {
      type: 'text/csv',
    });
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByText('aliases.csv')).toBeInTheDocument();
    fireEvent.click(upload);
    expect(onUpload).toHaveBeenCalledWith(file);
  });

  it('shows the lines of the file that are not valid', () => {
    render(
      <UploadAliasesModal
        isOpen
        onOpenChange={vi.fn()}
        onUpload={vi.fn()}
        error="Found 1 errors in CSV file."
        csvErrors={[
          {
            line_number: 3,
            line: 'badline',
            message: 'Each line must have 2 or more columns.',
          },
        ]}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Found 1 errors in CSV file.');
    expect(alert).toHaveTextContent(
      'Line 3: badline – Each line must have 2 or more columns.',
    );
  });
});
