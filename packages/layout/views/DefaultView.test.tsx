import { render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import installWidgets from '../config/widgets';
import DefaultView from './DefaultView';

const router = vi.hoisted(() => ({
  rootData: undefined as unknown,
  routeData: undefined as unknown,
}));

vi.mock('react-router', () => ({
  useRouteLoaderData: vi.fn(() => router.rootData),
  useLoaderData: vi.fn(() => router.routeData),
}));

// jsdom can't parse cascade layers.
vi.mock('./DefaultView.module.css', () => ({ default: { view: 'view' } }));

vi.mock('../blocks/RenderBlocks', () => ({
  default: () => <div data-testid="render-blocks" />,
}));

const content = {
  '@id': '/en/dataset',
  '@type': 'Dataset',
  title: 'My dataset',
  description: 'Data about things.',
  published: true,
  source: 'https://example.com/data',
  subjects: ['data', 'open'],
  effective: '2026-12-01T10:00:00+00:00',
};

const contentSchema = {
  fieldsets: [
    {
      id: 'default',
      title: 'Default',
      fields: ['title', 'description', 'published', 'source'],
    },
    { id: 'details', title: 'Details', fields: ['notes'] },
    { id: 'categorization', title: 'Categorization', fields: ['subjects'] },
    { id: 'dates', title: 'Dates', fields: ['effective'] },
  ],
  properties: {
    title: { title: 'Title', type: 'string' },
    description: { title: 'Summary', type: 'string', widget: 'textarea' },
    published: { title: 'Published', type: 'boolean' },
    source: { title: 'Source', type: 'string', widget: 'url' },
    notes: { title: 'Notes', type: 'string' },
    subjects: { title: 'Tags', type: 'array' },
    effective: { title: 'Publishing Date', type: 'string', widget: 'datetime' },
  },
};

describe('DefaultView', () => {
  beforeAll(() => {
    installWidgets(config);
  });

  beforeEach(() => {
    router.rootData = { content };
    router.routeData = { content, contentSchema };
  });

  it('renders the blocks of a content with blocks', () => {
    router.rootData = {
      content: { ...content, blocks: {}, blocks_layout: { items: [] } },
    };
    render(<DefaultView />);

    expect(screen.getByTestId('render-blocks')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('renders the fields of a content without blocks, by fieldset', async () => {
    const { container } = render(<DefaultView />);

    // The title is the page's heading, without a label.
    expect(
      screen.getByRole('heading', { level: 1, name: 'My dataset' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Title:')).not.toBeInTheDocument();

    // Each other field: its label, and its value with its view widget.
    const summary = screen.getByText('Summary:').closest('dl')!;
    expect(within(summary).getByText('Data about things.')).toBeInTheDocument();
    const published = screen.getByText('Published:').closest('dl')!;
    expect(
      within(published).getByText('layout.widgets.yes'),
    ).toBeInTheDocument();
    const source = screen.getByText('Source:').closest('dl')!;
    expect(within(source).getByRole('link')).toHaveAttribute(
      'href',
      'https://example.com/data',
    );

    // Fieldsets other than the default one get a heading. An empty field
    // keeps its label, like in Volto.
    expect(
      screen.getByRole('heading', { level: 2, name: 'Details' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Notes:')).toBeInTheDocument();

    // Like Volto, the view leaves out the categorization, dates, ownership and
    // settings fieldsets.
    expect(screen.queryByText('Categorization')).not.toBeInTheDocument();
    expect(screen.queryByText('Tags:')).not.toBeInTheDocument();
    expect(screen.queryByText('Publishing Date:')).not.toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders the title only without the schema of the content type', () => {
    router.routeData = { content };
    render(<DefaultView />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'My dataset' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Summary:')).not.toBeInTheDocument();
  });

  it('renders nothing without the root data', () => {
    router.rootData = undefined;
    const { container } = render(<DefaultView />);

    expect(container).toBeEmptyDOMElement();
  });
});
