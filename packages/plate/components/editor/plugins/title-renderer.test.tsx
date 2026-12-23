import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Value } from 'platejs';

import { PlateRenderer } from '..';
import { BELOW_TITLE_SLOT, TitleRendererBlock } from './title-renderer';

const value: Value = [
  { type: 'title', children: [{ text: 'Page title' }] },
  { type: 'p', children: [{ text: 'Body' }] },
];

const editorConfig = { plugins: [TitleRendererBlock] };

describe('TitleRendererBlock', () => {
  it('renders the title without a slot when no app renders slots', () => {
    const { container } = render(
      <PlateRenderer editorConfig={editorConfig} value={value} />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Page title' }),
    ).toHaveClass('slate-title');
    expect(container.querySelector('.slate-below-title')).toBeNull();
  });

  it('renders the belowTitle slot right after the title', () => {
    const renderSlot = vi.fn((name: string) =>
      name === BELOW_TITLE_SLOT ? <p>By Jane</p> : null,
    );

    render(
      <PlateRenderer
        editorConfig={editorConfig}
        value={value}
        renderSlot={renderSlot}
      />,
    );

    expect(renderSlot).toHaveBeenCalledWith('belowTitle');
    const heading = screen.getByRole('heading', { level: 1 });
    const slot = heading.nextElementSibling;
    expect(slot).toHaveClass('slate-below-title');
    expect(slot).toHaveAttribute('contenteditable', 'false');
    expect(slot).toHaveTextContent('By Jane');
  });

  it('renders no wrapper when the slot is empty', () => {
    const { container } = render(
      <PlateRenderer
        editorConfig={editorConfig}
        value={value}
        renderSlot={() => null}
      />,
    );

    expect(container.querySelector('.slate-below-title')).toBeNull();
  });
});
