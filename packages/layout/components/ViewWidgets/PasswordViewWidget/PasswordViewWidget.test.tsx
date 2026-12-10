import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PasswordViewWidget } from './PasswordViewWidget';

describe('PasswordViewWidget', () => {
  it('hides the password', () => {
    const { container } = render(<PasswordViewWidget value="secret" />);

    expect(screen.getByText('********')).toBeInTheDocument();
    expect(container).not.toHaveTextContent('secret');
  });

  it('renders nothing without a value', () => {
    const { container } = render(<PasswordViewWidget value={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
