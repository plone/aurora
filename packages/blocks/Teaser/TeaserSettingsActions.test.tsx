import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { BlocksFormData } from '@plone/types';
import TeaserSettingsActions from './TeaserSettingsActions';

const registerFetch = (method: (...args: any[]) => any) =>
  config.registerUtility({
    name: 'default',
    type: 'fetchContentItem',
    method,
  });

const data = (values: Record<string, unknown> = {}) =>
  ({
    '@type': 'teaser',
    href: [
      {
        '@id': '/news/item',
        '@type': 'Document',
        title: 'Old title',
        description: 'Old description',
      },
    ],
    title: 'Old title',
    description: 'Old description',
    ...values,
  }) as BlocksFormData;

describe('TeaserSettingsActions', () => {
  afterEach(() => {
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.fetchContentItem;
  });

  it('takes the current texts and image of the target', async () => {
    const fetchItem = vi.fn().mockResolvedValue({
      '@id': '/news/item',
      '@type': 'Document',
      title: 'New title',
      description: 'New description',
      head_title: 'Kicker',
      image_field: 'image',
      image_scales: { image: [{ download: '@@images/image.png' }] },
      review_state: 'published',
    });
    registerFetch(fetchItem);
    const onChangeBlock = vi.fn();
    render(
      <TeaserSettingsActions
        data={data({ preview_image: [{ '@id': '/an-image' }] })}
        onChangeBlock={onChangeBlock}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset to target' }));

    await waitFor(() => expect(onChangeBlock).toHaveBeenCalled());
    expect(fetchItem.mock.calls[0][0]).toBe('/news/item');
    expect(onChangeBlock).toHaveBeenCalledWith({
      '@type': 'teaser',
      href: [
        {
          '@id': '/news/item',
          '@type': 'Document',
          title: 'New title',
          description: 'New description',
          head_title: 'Kicker',
          image_field: 'image',
          image_scales: { image: [{ download: '@@images/image.png' }] },
        },
      ],
      title: 'New title',
      description: 'New description',
      head_title: 'Kicker',
      preview_image: undefined,
    });
  });

  it('says so when the target is gone', async () => {
    registerFetch(vi.fn().mockResolvedValue(undefined));
    const onChangeBlock = vi.fn();
    render(
      <TeaserSettingsActions data={data()} onChangeBlock={onChangeBlock} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset to target' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The target could not be read',
    );
    expect(onChangeBlock).not.toHaveBeenCalled();
  });

  it('has nothing to offer for an external link', () => {
    registerFetch(vi.fn());
    const { container } = render(
      <TeaserSettingsActions
        data={data({
          href: [{ '@id': 'https://plone.org/', title: 'plone.org' }],
        })}
        onChangeBlock={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
