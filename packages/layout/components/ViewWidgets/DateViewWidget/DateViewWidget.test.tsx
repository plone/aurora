import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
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

  it('renders the date of a date and time in UTC on the server', () => {
    const html = renderToString(
      <DateViewWidget value="2026-12-01T23:30:00Z" />,
    );

    expect(html).toContain('Dec 1, 2026 UTC</time>');
  });

  it('renders the local date of a date and time, in the language of the page', () => {
    const value = '2026-12-01T10:00:00Z';
    i18n.language = 'de';
    try {
      render(<DateViewWidget value={value} />);
      const expected = new Intl.DateTimeFormat('de', {
        dateStyle: 'medium',
      }).format(new Date(value));
      expect(screen.getByText(expected)).toHaveAttribute(
        'title',
        expect.stringMatching(/ UTC$/),
      );
    } finally {
      i18n.language = 'en';
    }
  });

  it('renders nothing without a value', () => {
    const { container } = render(<DateViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
