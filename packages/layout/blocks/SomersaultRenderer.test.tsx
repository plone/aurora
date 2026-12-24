import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import { MAIN_REGION, PLATE_TYPE } from '@plone/plate/constants';
import { ContentTypeCondition } from '../helpers';
import type { SlotComponentProps } from '../slots/SlotRenderer';
import SomersaultRenderer from './SomersaultRenderer';

const makeContent = (type: string) =>
  ({
    '@id': 'http://localhost:3000/my-post',
    '@type': type,
    title: 'My post',
    blocks: {
      [MAIN_REGION]: {
        '@type': PLATE_TYPE,
        value: [
          { type: 'title', children: [{ text: 'My post' }] },
          { type: 'p', children: [{ text: 'Body text' }] },
        ],
      },
    },
    blocks_layout: { items: [] },
  }) as unknown as Content;

const Byline = ({ content, location }: SlotComponentProps) => (
  <p>
    Byline of {content.title} at {location.pathname}
  </p>
);

describe('SomersaultRenderer', () => {
  afterEach(() => {
    config.slots = {};
  });

  it('renders the belowTitle slot after the title, with content and location', () => {
    config.registerSlotComponent({
      slot: 'belowTitle',
      name: 'byline',
      component: Byline,
      predicates: [ContentTypeCondition(['Post'])],
    });

    render(
      <MemoryRouter initialEntries={['/my-post']}>
        <SomersaultRenderer content={makeContent('Post')} />
      </MemoryRouter>,
    );

    const slot = screen.getByRole('heading', { level: 1 }).nextElementSibling;
    expect(slot).toHaveClass('slate-below-title');
    expect(slot).toHaveTextContent('Byline of My post at /my-post');
  });

  it('renders no slot wrapper when no component applies', () => {
    config.registerSlotComponent({
      slot: 'belowTitle',
      name: 'byline',
      component: Byline,
      predicates: [ContentTypeCondition(['Post'])],
    });

    const { container } = render(
      <MemoryRouter initialEntries={['/my-page']}>
        <SomersaultRenderer content={makeContent('Document')} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Body text')).toBeInTheDocument();
    expect(container.querySelector('.slate-below-title')).toBeNull();
  });
});
