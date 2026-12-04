import React from 'react';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Icon } from './Icon';
import { AddIcon } from '../icons';

describe('Icon', () => {
  it('is hidden from assistive technology when it has no label', () => {
    const { container } = render(
      <Icon>
        <svg />
      </Icon>,
    );
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('role', 'img');
  });

  it('is exposed to assistive technology when it has a label', () => {
    const { container } = render(
      <Icon aria-label="Add">
        <svg />
      </Icon>,
    );
    const svg = container.querySelector('svg');

    expect(svg).not.toHaveAttribute('aria-hidden');
    expect(svg).toHaveAttribute('aria-label', 'Add');
  });

  it('renders a generated icon as an svg', () => {
    const { container } = render(<AddIcon />);

    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('sets the size as SVG attributes, scaled by CSS custom properties', () => {
    const { container } = render(<AddIcon size="sm" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveClass('q', 'icon', 'icon-sm');
    expect(svg).toHaveAttribute(
      'width',
      'var(--quanta-icon-size-sm, calc(var(--quanta-icon-size, 0.25rem) * 5))',
    );
    expect(svg).toHaveAttribute('height', svg?.getAttribute('width'));
  });

  it("keeps the SVG's own size without a size", () => {
    const { container } = render(<AddIcon />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('width', '24');
    expect(svg).toHaveAttribute('height', '24');
  });

  it('sets the fill and pointer events as attributes, not styles', () => {
    const { container } = render(<AddIcon className="my-icon" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('fill', 'currentColor');
    expect(svg).toHaveAttribute('pointer-events', 'none');
    expect(svg).toHaveClass('q', 'icon', 'my-icon');
    expect(svg).not.toHaveStyle({ fill: 'currentColor' });
  });

  it('sets the display as an inline style, through a custom property', () => {
    const { container } = render(
      <>
        <AddIcon />
        <AddIcon style={{ display: 'block' }} />
      </>,
    );
    const [plain, block] = container.querySelectorAll('svg');

    // An inline style, so CSS resets that make every `svg` a block, such as
    // Tailwind's preflight, don't break icons inline with text.
    expect(plain.style.display).toBe(
      'var(--quanta-icon-display, inline-block)',
    );
    expect(block.style.display).toBe('block');
  });

  it('sets an explicit color as an inline style', () => {
    const { container } = render(
      <>
        <AddIcon color="--quanta-sapphire" />
        <AddIcon color="#aaa" style={{ opacity: 0.5 }} />
      </>,
    );
    const [custom, hex] = container.querySelectorAll('svg');

    expect(custom).toHaveStyle({ fill: 'var(--quanta-sapphire)' });
    expect(hex).toHaveStyle({ fill: '#aaa', opacity: '0.5' });
  });

  it('has no a11y violations', async () => {
    const { container } = render(<AddIcon aria-label="Add" />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
