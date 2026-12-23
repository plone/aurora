import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BlockEditProps } from '@plone/types';
import VideoBlockEdit from './VideoBlockEdit';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const makeProps = (data: Record<string, unknown>, setBlock = vi.fn()) =>
  ({
    block: 'video-id',
    data: { '@type': 'video', ...data },
    setBlock,
  }) as unknown as BlockEditProps;

describe('VideoBlockEdit', () => {
  it('shows the placeholder while the block has no video', () => {
    const { container } = render(<VideoBlockEdit {...makeProps({})} />);

    expect(container.querySelector('.block-video__placeholder')).not.toBeNull();
    expect(
      screen.getByText('blocks.video.placeholder-title'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    'https://www.youtube.com/watch?v=KqjeO_ekW3g',
    'https://vimeo.com/76979871',
    '/videos/clip.mp4',
  ])('stores the video URL %s', (url) => {
    const setBlock = vi.fn();
    render(<VideoBlockEdit {...makeProps({}, setBlock)} />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: ` ${url} ` } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(setBlock).toHaveBeenCalledWith({ '@type': 'video', url });
  });

  it('refuses a URL without a player', () => {
    const setBlock = vi.fn();
    render(<VideoBlockEdit {...makeProps({}, setBlock)} />);

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'https://plone.org' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'blocks.video.url-submit' }),
    );

    expect(setBlock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'blocks.video.url-error',
    );
  });

  it('offers to correct a stored URL that it cannot play', () => {
    render(<VideoBlockEdit {...makeProps({ url: 'https://plone.org' })} />);

    expect(screen.getByRole('textbox')).toHaveValue('https://plone.org');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('follows a stored URL that changes elsewhere', () => {
    const { rerender } = render(
      <VideoBlockEdit {...makeProps({ url: 'https://plone' })} />,
    );
    rerender(<VideoBlockEdit {...makeProps({ url: 'https://plone.org' })} />);

    expect(screen.getByRole('textbox')).toHaveValue('https://plone.org');
  });

  it('shows the player of a video', () => {
    render(
      <VideoBlockEdit {...makeProps({ url: 'https://vimeo.com/76979871' })} />,
    );

    expect(screen.getByTitle('Vimeo video')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
