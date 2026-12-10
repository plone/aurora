import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BooleanViewWidget } from './BooleanViewWidget';

const i18n = vi.hoisted(() => ({ language: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n }),
}));

describe('BooleanViewWidget', () => {
  it('renders yes or no, and false too', () => {
    const { rerender } = render(<BooleanViewWidget value={true} />);
    expect(screen.getByText('layout.widgets.yes')).toBeInTheDocument();

    rerender(<BooleanViewWidget value={false} />);
    expect(screen.getByText('layout.widgets.no')).toBeInTheDocument();
  });

  it('renders nothing without a value', () => {
    const { container } = render(<BooleanViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
