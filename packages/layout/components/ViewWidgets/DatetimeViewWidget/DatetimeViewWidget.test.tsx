import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DatetimeViewWidget } from './DatetimeViewWidget';

const i18n = vi.hoisted(() => ({ language: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n }),
}));

const VALUE = '2026-12-01T10:00:00Z';

/** The value in the time zone of the test run, as the browser shows it. */
const local = (locale = 'en') =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(VALUE));

describe('DatetimeViewWidget', () => {
  it('renders the value in UTC on the server', () => {
    const html = renderToString(<DatetimeViewWidget value={VALUE} />);

    expect(html).toContain('Dec 1, 2026, 10:00');
    expect(html).toContain(' UTC</time>');
    expect(html).toContain(`dateTime="${VALUE}"`);
  });

  it('hydrates the UTC value, then shows the local time with the UTC value as its tooltip', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<DatetimeViewWidget value={VALUE} />);
    document.body.appendChild(container);
    const onRecoverableError = vi.fn();

    await act(async () => {
      hydrateRoot(container, <DatetimeViewWidget value={VALUE} />, {
        onRecoverableError,
      });
    });

    // Server and browser rendered the same markup: no hydration mismatch.
    expect(onRecoverableError).not.toHaveBeenCalled();
    const time = container.querySelector('time')!;
    expect(time).toHaveTextContent(local());
    expect(time.title).toMatch(/^Dec 1, 2026, 10:00.* UTC$/);
    container.remove();
  });

  it('renders the local time in the language of the page', () => {
    i18n.language = 'de';
    try {
      render(<DatetimeViewWidget value={VALUE} />);
      expect(screen.getByText(local('de'))).toHaveClass('datetime', 'widget');
    } finally {
      i18n.language = 'en';
    }
  });

  it('renders a day without a time, without a time zone', () => {
    render(<DatetimeViewWidget value="2026-12-01" />);

    const day = screen.getByText('Dec 1, 2026');
    expect(day).not.toHaveAttribute('title');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<DatetimeViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
