import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DateViewWidget } from './DateViewWidget';

const i18n = vi.hoisted(() => ({ language: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n }),
}));

describe('DateViewWidget', () => {
  it('renders a day without moving it to another time zone', () => {
    render(<DateViewWidget value="2026-12-01" />);

    expect(screen.getByText('Dec 1, 2026')).toHaveClass('date', 'widget');
  });

  it('renders the date of a date and time, in the language of the page', () => {
    i18n.language = 'de';
    try {
      render(<DateViewWidget value="2026-12-01T10:00:00Z" />);
      expect(screen.getByText('01.12.2026')).toBeInTheDocument();
    } finally {
      i18n.language = 'en';
    }
  });

  it('renders nothing without a value', () => {
    const { container } = render(<DateViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
