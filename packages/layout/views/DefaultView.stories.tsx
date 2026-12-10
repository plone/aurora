import type { Meta, StoryObj } from '@storybook/react-vite';
import DefaultView from './DefaultView';

/**
 * A content of a type without blocks: a speaker of a conference, with fields
 * that use most of the view widgets.
 */
const content = {
  '@id': '/en/speakers/jane-doe',
  '@type': 'Speaker',
  title: 'Jane Doe',
  description: 'Core developer and conference speaker.',
  bio: {
    'content-type': 'text/html',
    data: '<p>Jane has contributed to Plone for <strong>ten years</strong>. She maintains <a href="https://plone.org">several packages</a> and organizes sprints.</p>',
    encoding: 'utf8',
  },
  email: 'jane@example.com',
  website: 'https://example.com/jane',
  keynote: true,
  level: { token: 'advanced', title: 'Advanced' },
  topics: [
    { token: 'frontend', title: 'Frontend' },
    { token: 'accessibility', title: 'Accessibility' },
  ],
  talk_date: '2026-10-14',
  talk_start: '2026-10-14T14:30:00+00:00',
  slides: {
    download: '/en/speakers/jane-doe/@@download/slides',
    filename: 'plone-aurora.pdf',
    size: 2457600,
    'content-type': 'application/pdf',
  },
  portrait: {
    download: 'https://picsum.photos/id/64/300/300',
    size: 48000,
    'content-type': 'image/jpeg',
  },
  relatedItems: [
    {
      '@id': '/en/talks/aurora',
      '@type': 'Document',
      title: 'Plone Aurora in practice',
      description: 'The talk of the keynote.',
    },
    {
      '@id': '/en/news/speakers',
      '@type': 'News Item',
      title: 'Speakers announced',
    },
  ],
  subjects: ['plone', 'react'],
};

/** The schema of the type, as `@types/Speaker` gives it. */
const contentSchema = {
  fieldsets: [
    {
      id: 'default',
      title: 'Default',
      fields: ['title', 'description', 'bio', 'email', 'website', 'portrait'],
    },
    {
      id: 'talk',
      title: 'Talk',
      fields: [
        'keynote',
        'level',
        'topics',
        'talk_date',
        'talk_start',
        'slides',
        'relatedItems',
      ],
    },
    // Like Volto, the view leaves out these fieldsets.
    { id: 'categorization', title: 'Categorization', fields: ['subjects'] },
  ],
  properties: {
    title: { title: 'Name', type: 'string' },
    description: { title: 'Summary', type: 'string', widget: 'textarea' },
    bio: { title: 'Biography', type: 'string', widget: 'richtext' },
    email: { title: 'Email', type: 'string', widget: 'email' },
    website: { title: 'Website', type: 'string', widget: 'url' },
    portrait: { title: 'Portrait', type: 'object', factory: 'Image' },
    keynote: { title: 'Keynote speaker', type: 'boolean' },
    level: { title: 'Level', type: 'string', factory: 'Choice' },
    topics: { title: 'Topics', type: 'array' },
    talk_date: { title: 'Day of the talk', type: 'string', widget: 'date' },
    talk_start: { title: 'Start', type: 'string', widget: 'datetime' },
    slides: { title: 'Slides', type: 'object', factory: 'File' },
    relatedItems: {
      title: 'Related Items',
      type: 'array',
      factory: 'Relation List',
    },
    subjects: { title: 'Tags', type: 'array' },
  },
};

const meta = {
  title: 'Layout/Views/DefaultView',
  component: DefaultView,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof DefaultView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The fields of a content without blocks, by fieldset. */
export const WithoutBlocks: Story = {
  parameters: {
    router: {
      parentLoaderData: { content },
      loaderData: { content, contentSchema },
    },
  },
};

/**
 * Without the schema of the type, such as for an anonymous visitor, whom the
 * backend doesn't give it: the title only.
 */
export const WithoutSchema: Story = {
  parameters: {
    router: {
      parentLoaderData: { content },
      loaderData: { content },
    },
  },
};
