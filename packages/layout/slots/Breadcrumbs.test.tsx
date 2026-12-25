import '@testing-library/jest-dom';
import { beforeAll, describe, expect, test } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import config from '@plone/registry';
import { Breadcrumb, Breadcrumbs as PCBreadcrumbs } from '@plone/components';
import Breadcrumbs from './Breadcrumbs';
import type { SlotComponentProps } from './SlotRenderer';

const content = {
  '@components': {
    breadcrumbs: {
      root: '/',
      items: [{ '@id': '/news', title: 'News' }],
    },
  },
} as unknown as SlotComponentProps['content'];

const location = {
  pathname: '/news',
} as unknown as SlotComponentProps['location'];

describe('Breadcrumbs', () => {
  beforeAll(() => {
    config.registerComponent({ name: 'Breadcrumb', component: Breadcrumb });
    config.registerComponent({
      name: 'Breadcrumbs',
      component: PCBreadcrumbs,
    });
  });

  test('names the navigation landmark that wraps the trail', () => {
    render(<Breadcrumbs content={content} location={location} />);
    const nav = screen.getByRole('navigation', { name: 'Breadcrumbs' });
    expect(within(nav).getByText('News')).toBeInTheDocument();
  });
});
