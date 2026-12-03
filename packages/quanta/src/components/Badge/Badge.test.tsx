import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('renders a primary badge by default', () => {
    render(<Badge>New</Badge>);
    const badge = screen.getByText('New');
    expect(badge.tagName).toBe('SPAN');
    expect(badge).toHaveClass(
      'shrink-0',
      'rounded-full',
      'px-2',
      'py-0.5',
      'text-xs',
      'font-semibold',
      'bg-quanta-arctic',
      'text-quanta-royal',
    );
  });

  it('applies the classes of the color', () => {
    render(<Badge color="warning">Undo</Badge>);
    expect(screen.getByText('Undo')).toHaveClass(
      'bg-quanta-cream',
      'text-quanta-bronze',
    );
  });

  it('merges a className and forwards other props', () => {
    render(
      <Badge color="danger" className="ml-2" data-testid="badge">
        Error
      </Badge>,
    );
    const badge = screen.getByTestId('badge');
    expect(badge).toHaveClass('ml-2', 'bg-quanta-ballet', 'text-quanta-wine');
  });
});
