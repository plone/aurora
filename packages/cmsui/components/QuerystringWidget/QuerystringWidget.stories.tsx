import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  RouterProvider,
  createMemoryRouter,
  type LoaderFunctionArgs,
} from 'react-router';
import { fn } from 'storybook/test';
import type { QuerystringValue } from './QuerystringWidgetContext';
import { QuerystringWidget } from './QuerystringWidget';

// Plone's operations, as stored in the criteria.
const OPERATION = 'plone.app.querystring.operation';
const ANY = `${OPERATION}.selection.any`;
const ALL = `${OPERATION}.selection.all`;
const NONE = `${OPERATION}.selection.none`;
const CURRENT_USER = `${OPERATION}.string.currentUser`;
const CONTAINS = `${OPERATION}.string.contains`;
const ABSOLUTE_PATH = `${OPERATION}.string.absolutePath`;
const NAVIGATION_PATH = `${OPERATION}.string.path`;
const RELATIVE_PATH = `${OPERATION}.string.relativePath`;
const AFTER_TODAY = `${OPERATION}.date.afterToday`;
const BEFORE_DATE = `${OPERATION}.date.lessThan`;
const AFTER_DATE = `${OPERATION}.date.largerThan`;
const BETWEEN_DATES = `${OPERATION}.date.between`;
const WITHIN_LAST = `${OPERATION}.date.largerThanRelativeDate`;

const matchesAnyOf = {
  title: 'Matches any of',
  description: null,
  widget: 'MultipleSelectionWidget',
};
const matchesNoneOf = {
  title: 'Matches none of',
  description: null,
  widget: 'MultipleSelectionWidget',
};
const dateOperators = {
  [BEFORE_DATE]: {
    title: 'Before date',
    description: null,
    widget: 'DateWidget',
  },
  [AFTER_DATE]: {
    title: 'After date',
    description: null,
    widget: 'DateWidget',
  },
  [BETWEEN_DATES]: {
    title: 'Between dates',
    description: null,
    widget: 'DateRangeWidget',
  },
  [WITHIN_LAST]: {
    title: 'Within last',
    description: null,
    widget: 'RelativeDateWidget',
  },
};

interface QuerystringWidgetStoryProps {
  label?: string;
  description?: string;
  errorMessage?: string;
  value?: QuerystringValue;
  defaultValue?: QuerystringValue;
  onChange?: (value: QuerystringValue) => void;
  /** Render the widget at the width of the block settings sidebar. */
  inSidebar?: boolean;
}

const createQuerystringLoader = () => {
  return ({ request }: LoaderFunctionArgs) => {
    return {
      content: {
        '@id': '/Test/Document',
      },
    };
  };
};

const createQuerystringRouter = ({
  inSidebar,
  ...props
}: QuerystringWidgetStoryProps) =>
  createMemoryRouter(
    [
      {
        id: 'root',
        path: '/',
        loader: createQuerystringLoader(),
        element: (
          <div className="min-h-screen bg-white p-8">
            <div className={inSidebar ? 'w-60' : 'max-w-2xl'}>
              <QuerystringWidget {...(props as any)} />
            </div>
          </div>
        ),
      },
      {
        path: '/@queryStringOptions',
        // The indexes as Plone's `@querystring` endpoint gives them, with the
        // operators and widgets of a Plone 6 site.
        loader: () => ({
          indexes: {
            Creator: {
              title: 'Creator',
              description: 'The person that created an item',
              enabled: true,
              sortable: true,
              group: 'Metadata',
              operators: {
                [CURRENT_USER]: {
                  title: 'Current logged in user',
                  description: null,
                  widget: null,
                },
                [ANY]: matchesAnyOf,
                [NONE]: matchesNoneOf,
              },
              values: {
                admin: { title: 'admin' },
                site_owner: { title: 'site_owner' },
              },
            },
            Title: {
              title: 'Title',
              description: "Text search of an item's title",
              enabled: true,
              sortable: false,
              group: 'Text',
              operators: {
                [CONTAINS]: {
                  title: 'Contains',
                  description: null,
                  widget: 'StringWidget',
                },
              },
            },
            Subject: {
              title: 'Tag',
              description: 'Tags are used for organization of content',
              enabled: true,
              sortable: false,
              group: 'Text',
              operators: {
                [ANY]: matchesAnyOf,
                [ALL]: {
                  title: 'Matches all of',
                  description: null,
                  widget: 'MultipleSelectionWidget',
                },
                [NONE]: matchesNoneOf,
              },
              values: {
                aurora: { title: 'aurora' },
                plone: { title: 'plone' },
                news: { title: 'news' },
              },
            },
            path: {
              title: 'Location',
              description: 'The location of an item',
              enabled: true,
              sortable: false,
              group: 'Metadata',
              operators: {
                [ABSOLUTE_PATH]: {
                  title: 'Absolute path',
                  description: null,
                  widget: 'ReferenceWidget',
                },
                [NAVIGATION_PATH]: {
                  title: 'Navigation path',
                  description: null,
                  widget: 'ReferenceWidget',
                },
                [RELATIVE_PATH]: {
                  title: 'Relative path',
                  description: null,
                  widget: 'RelativePathWidget',
                },
              },
            },
            modified: {
              title: 'Modification date',
              description: 'The time and date an item was last modified',
              enabled: true,
              sortable: true,
              group: 'Dates',
              operators: dateOperators,
            },
            created: {
              title: 'Creation date',
              description: 'The date an item was created',
              enabled: true,
              sortable: true,
              group: 'Dates',
              operators: dateOperators,
            },
            review_state: {
              title: 'Review state',
              description: "An item's workflow state (e.g.published)",
              enabled: true,
              sortable: true,
              group: 'Metadata',
              operators: { [ANY]: matchesAnyOf, [NONE]: matchesNoneOf },
              values: {
                published: { title: 'Published' },
                pending: { title: 'Pending review' },
                private: { title: 'Private' },
              },
            },
            portal_type: {
              title: 'Type',
              description: "An item's type (e.g. Event)",
              enabled: true,
              sortable: false,
              group: 'Metadata',
              operators: { [ANY]: matchesAnyOf, [NONE]: matchesNoneOf },
              values: {
                Document: { title: 'Page' },
                'News Item': { title: 'News Item' },
                Event: { title: 'Event' },
                Folder: { title: 'Folder' },
                Image: { title: 'Image' },
                File: { title: 'File' },
              },
            },
            effective: {
              title: 'Effective date',
              description: 'The time and date an item was first published',
              enabled: true,
              sortable: true,
              group: 'Dates',
              operators: dateOperators,
            },
            start: {
              title: 'Event start date',
              description: 'The start date and time of an event',
              enabled: true,
              sortable: true,
              group: 'Dates',
              operators: {
                [AFTER_TODAY]: {
                  title: 'After today',
                  description: null,
                  widget: null,
                },
                ...dateOperators,
              },
            },
            getObjPositionInParent: {
              title: 'Order in folder',
              description: 'The order of an item in its parent folder',
              enabled: false,
              sortable: true,
              group: 'Metadata',
              operators: {},
            },
            // Sortable, but not a criterion, like in Plone.
            sortable_title: {
              title: 'Sortable Title',
              description: "The sortable version of an item's title",
              enabled: false,
              sortable: true,
              group: 'Text',
              operators: {},
            },
          },
        }),
      },
      {
        path: '/@querystringSearch',
        loader: () => ({
          items: [
            {
              '@id': '/Test/example-news-item',
              '@type': 'News Item',
              title: 'Example news item',
              description: 'A sample result for the query-string search.',
            },
            {
              '@id': '/Test/example-page',
              '@type': 'Document',
              title: 'Example page',
              description: 'Another sample result.',
            },
          ],
          items_total: 2,
        }),
      },
    ],
    {
      initialEntries: ['/'],
    },
  );

const StoryRouter = (props: QuerystringWidgetStoryProps) => {
  const router = useMemo(() => createQuerystringRouter(props), [props]);
  return <RouterProvider router={router} />;
};

const meta = {
  component: QuerystringWidget,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
  args: {
    label: 'Search Criteria',
    description: 'Define search criteria to filter content',
    onChange: fn(),
  },
} satisfies Meta<QuerystringWidgetStoryProps>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default empty state of the QuerystringWidget with no criteria
 */
export const Default: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
};

/**
 * QuerystringWidget with a single criterion
 */
export const WithSingleCriterion: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    value: {
      query: [
        {
          i: 'portal_type',
          o: ANY,
          v: ['Document'],
        },
      ],
      sort_on: 'sortable_title',
      sort_order: 'ascending',
      limit: 100,
      b_size: 50,
    } as QuerystringValue,
  },
};

/**
 * QuerystringWidget with multiple criteria
 */
export const WithMultipleCriteria: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    value: {
      query: [
        {
          i: 'Creator',
          o: ANY,
          v: ['admin'],
        },
        {
          i: 'Title',
          o: CONTAINS,
          v: 'Document',
        },
        {
          i: 'modified',
          o: BEFORE_DATE,
          v: '2024-12-31',
        },
      ],
      sort_on: 'modified',
      sort_order: 'descending',
      limit: 50,
      b_size: 25,
    } as QuerystringValue,
  },
};

/**
 * QuerystringWidget with path criterion (shows depth field)
 */
export const WithPathCriterionAndDepth: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    value: {
      query: [
        {
          i: 'path',
          o: ABSOLUTE_PATH,
          v: '/Test/Folder',
        },
        {
          i: 'review_state',
          o: ANY,
          v: ['published'],
        },
      ],
      depth: 2,
      sort_on: 'sortable_title',
      sort_order: 'ascending',
      limit: 100,
      b_size: 50,
    } as QuerystringValue,
  },
};

/**
 * QuerystringWidget in error state
 */
export const WithError: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    label: 'Search Criteria',
    description: 'Define search criteria to filter content',
    errorMessage: 'Please check your search criteria',
    value: {
      query: [
        {
          i: 'Creator',
          o: ANY,
          v: [],
        },
      ],
    } as QuerystringValue,
  },
};

/**
 * QuerystringWidget with all options configured
 */
export const FullyConfigured: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    label: 'Advanced Search',
    description:
      'Build complex search queries by adding multiple criteria. Criteria are combined with AND logic.',
    value: {
      query: [
        {
          i: 'Title',
          o: CONTAINS,
          v: 'news',
        },
        {
          i: 'Creator',
          o: ANY,
          v: ['site_owner'],
        },
        {
          i: 'modified',
          o: AFTER_DATE,
          v: '2024-01-01',
        },
        {
          i: 'review_state',
          o: ANY,
          v: ['published', 'pending'],
        },
      ],
      sort_on: 'modified',
      sort_order: 'descending',
      limit: 200,
      b_size: 25,
    } as QuerystringValue,
  },
};

/**
 * QuerystringWidget with complex date-based criteria
 */
export const WithDateCriteria: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    label: 'Date-based Search',
    description: 'Filter content by creation and modification dates',
    value: {
      query: [
        {
          i: 'created',
          o: AFTER_DATE,
          v: '2024-01-01',
        },
        {
          i: 'modified',
          o: BEFORE_DATE,
          v: '2024-12-31',
        },
      ],
      sort_on: 'created',
      sort_order: 'descending',
      limit: 50,
      b_size: 10,
    } as QuerystringValue,
  },
};

/**
 * Each kind of value in the sidebar, chosen by the operator: a range of
 * dates, a number of days, and several tags.
 */
export const EachKindOfValue: Story = {
  render: (args) => <StoryRouter {...(args as any)} inSidebar />,
  args: {
    label: 'Query',
    value: {
      query: [
        { i: 'created', o: BETWEEN_DATES, v: ['2026-01-01', '2026-03-31'] },
        { i: 'modified', o: WITHIN_LAST, v: '7' },
        { i: 'Subject', o: ANY, v: ['plone', 'news'] },
      ],
    } as QuerystringValue,
  },
};

/**
 * A query saved by Volto: "Matches any of" and "Matches all of" keep their
 * values in a list, and the widget shows every one of them.
 */
export const SavedByVolto: Story = {
  render: (args) => <StoryRouter {...(args as any)} />,
  args: {
    value: {
      query: [
        {
          i: 'portal_type',
          o: ANY,
          v: ['Document', 'News Item'],
        },
        {
          i: 'Subject',
          o: ALL,
          v: ['plone', 'aurora'],
        },
      ],
      sort_on: 'modified',
      sort_order: 'descending',
    } as QuerystringValue,
  },
};

/**
 * A Listing block's query at the width of the block settings sidebar, where
 * the widget is used.
 */
export const InSidebar: Story = {
  render: (args) => <StoryRouter {...(args as any)} inSidebar />,
  args: {
    label: 'Query',
    description:
      'Enter a querystring to filter the content items to be listed. For example: "Type: News Item" or "path: /news".',
    value: {
      query: [
        {
          i: 'path',
          o: ABSOLUTE_PATH,
          v: '/demo-folder',
        },
        {
          i: 'portal_type',
          o: ANY,
          v: ['Document', 'News Item'],
        },
      ],
      depth: 1,
      sort_on: 'sortable_title',
      sort_order: 'ascending',
      b_size: 2,
    } as QuerystringValue,
  },
};

/**
 * A new listing in the sidebar: no criteria yet, with the queries to start
 * from that the site can run.
 */
export const EmptyInSidebar: Story = {
  render: (args) => <StoryRouter {...(args as any)} inSidebar />,
  args: {
    label: 'Query',
    description:
      'Enter a querystring to filter the content items to be listed. For example: "Type: News Item" or "path: /news".',
  },
};
