import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DatetimeViewWidget } from './DatetimeViewWidget';

const i18n = vi.hoisted(() => ({ language: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n }),
}));

describe('DatetimeViewWidget', () => {
  it('renders a date and time in the language of the page', () => {
    i18n.language = 'de';
    try {
      render(<DatetimeViewWidget value="2026-12-01T10:00:00Z" />);
      expect(screen.getByText(/01\.12\.2026/)).toHaveClass(
        'datetime',
        'widget',
      );
    } finally {
      i18n.language = 'en';
    }
  });

  it('renders a day without a time', () => {
    render(<DatetimeViewWidget value="2026-12-01" />);

    expect(screen.getByText('Dec 1, 2026')).toBeInTheDocument();
  });

  it('renders nothing without a value', () => {
    const { container } = render(<DatetimeViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
