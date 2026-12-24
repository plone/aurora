import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { axe } from 'jest-axe';
import config from '@plone/registry';
import type { SlotComponentProps } from '../SlotRenderer';
import installSettings from '../../config/settings';
import installSlots from '../../config/slots';
import RelatedItems from './RelatedItems';

const location = { pathname: '/' } as SlotComponentProps['location'];

const renderRelatedItems = (relatedItems: unknown, isAuthenticated = false) => {
  const content = { relatedItems } as SlotComponentProps['content'];
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '*',
        element: <RelatedItems content={content} location={location} />,
      },
    ],
    { hydrationData: { loaderData: { root: { isAuthenticated } } } },
  );
  return render(<RouterProvider router={router} />);
};

const page = { '@id': '/page', '@type': 'Document', title: 'A page' };
const file = { '@id': '/file', '@type': 'File', title: 'A file' };
const draft = {
  '@id': '/draft',
  '@type': 'Document',
  title: 'A draft',
  review_state: 'private',
};

const links = () =>
  screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('RelatedItems slot', () => {
  beforeEach(() => {
    installSettings(config);
  });

  afterEach(() => {
    config.slots = {};
  });

  it.each([[[]], [undefined], [null], [[null]]])(
    'renders nothing for %j',
    (relatedItems) => {
      const { container } = renderRelatedItems(relatedItems);
      expect(container.querySelector('nav')).toBeNull();
    },
  );

  it('lists the items in order, in a landmark named by its heading', async () => {
    const { container } = renderRelatedItems([page, null, file], true);

    const heading = screen.getByRole('heading', { level: 2 });
    expect(
      screen.getByRole('navigation', { name: heading.textContent! }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'A page' })).toBeInTheDocument();
    expect(links()).toEqual(['/page', '/file']);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('links to the file itself for anonymous visitors', () => {
    renderRelatedItems([file]);
    expect(links()).toEqual(['/file/@@download/file']);
  });

  it('lists private items only for signed in users', () => {
    const { unmount } = renderRelatedItems([page, draft]);
    expect(links()).toEqual(['/page']);
    unmount();

    renderRelatedItems([page, draft], true);
    expect(links()).toEqual(['/page', '/draft']);
  });

  it('can be hidden through the slots API', () => {
    const content = { '@type': 'Document' } as SlotComponentProps['content'];
    const shown = () =>
      (config.getSlot('belowContent', { content, location }) ?? []).some(
        ({ component }) => component === RelatedItems,
      );
    config.slots = {};
    installSlots(config);
    expect(shown()).toBe(true);

    config.unRegisterSlotComponent('belowContent', 'RelatedItems', 0);
    expect(shown()).toBe(false);
  });
});
