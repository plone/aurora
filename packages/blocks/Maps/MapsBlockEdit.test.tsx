import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BlockEditProps } from '@plone/types';
import MapsBlockEdit from './MapsBlockEdit';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        'blocks.maps.maps-block-input-placeholder': 'Paste the embed code…',
        'blocks.maps.placeholder-title': 'Add your Google Map',
        'blocks.maps.embed-code-submit': 'Use this embed code',
        'blocks.maps.embedded-map-block': 'Embedded Map Block',
        'blocks.maps.instructions': 'Get the code in Google Maps',
        'blocks.maps.code-error':
          'Embed code error, please follow the instructions and try again.',
      };
      return translations[key] || key;
    },
  }),
}));

const makeProps = (overrides: Partial<BlockEditProps> = {}) =>
  ({
    block: 'test-block-id',
    data: {},
    selected: true,
    onChangeBlock: vi.fn(),
    ...overrides,
  }) as BlockEditProps;

describe('MapsBlockEdit', () => {
  it('renders iframe when url is already set', () => {
    render(
      <MapsBlockEdit
        {...makeProps({
          data: { url: 'https://maps.example.com/?q=' } as any,
        })}
      />,
    );

    const iframe = screen.getByTitle('Embedded Map Block');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute('src', 'https://maps.example.com/?q=');
  });

  it('renders the placeholder with its field and instructions', () => {
    const { container } = render(<MapsBlockEdit {...makeProps()} />);

    expect(container.querySelector('.block-maps__placeholder')).not.toBeNull();
    expect(screen.getByText('Add your Google Map')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Paste the embed code…'),
    ).toBeInTheDocument();
    expect(screen.getByText('Get the code in Google Maps')).toBeInTheDocument();
  });

  it('stores the address of the map in the embed code', () => {
    const onChangeBlock = vi.fn();
    render(<MapsBlockEdit {...makeProps({ onChangeBlock })} />);

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '<iframe src="https://maps.example.com/a"></iframe>' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Use this embed code' }),
    );

    expect(onChangeBlock).toHaveBeenCalledWith('test-block-id', {
      url: 'https://maps.example.com/a',
    });
  });

  it.each(['not-an-iframe', '<iframe></iframe>'])(
    'shows an error for the invalid embed code %s, until it changes',
    (value) => {
      const onChangeBlock = vi.fn();
      render(<MapsBlockEdit {...makeProps({ onChangeBlock })} />);
      const input = screen.getByRole('textbox');

      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(screen.getByRole('alert')).toHaveTextContent('Embed code error');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(onChangeBlock).not.toHaveBeenCalled();

      fireEvent.change(input, { target: { value: '<iframe' } });
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('renders map overlay only when block is not selected', () => {
    const { container, rerender } = render(
      <MapsBlockEdit {...makeProps({ selected: false })} />,
    );

    expect(container.querySelector('.map-overlay')).toBeInTheDocument();

    rerender(<MapsBlockEdit {...makeProps({ selected: true })} />);
    expect(container.querySelector('.map-overlay')).not.toBeInTheDocument();
  });
});
