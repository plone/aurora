import type { Meta, StoryObj } from '@storybook/react-vite';
import config from '@plone/registry';
import installSettings from '@plone/layout/config/settings';
import { LinksToItem, type LinksToItemRelations } from './LinksToItem';

// The icons of the content types.
installSettings(config);

const target = {
  '@id': '/my-page',
  '@type': 'Document',
  UID: 'target-uid',
  description: '',
  review_state: 'published',
  title: 'My page',
  type_title: 'Page',
};

const source = (
  id: string,
  title: string,
  review_state: string,
  type_title: string,
) => ({
  '@id': `/${id}`,
  '@type': type_title === 'News Item' ? 'News Item' : 'Document',
  UID: `${id}-uid`,
  description: '',
  review_state,
  title,
  type_title,
});

const relations: LinksToItemRelations = {
  isReferencing: {
    items: [
      { source: source('about', 'About us', 'published', 'Page'), target },
      {
        source: source('news/launch', 'We launched', 'private', 'News Item'),
        target,
      },
    ],
    items_total: 2,
  },
  relatedItems: {
    items: [
      { source: source('contact', 'Contact', 'published', 'Page'), target },
    ],
    items_total: 1,
  },
  preview_image_link: {
    items: [
      {
        source: source('news/teaser', 'Teaser', 'pending', 'News Item'),
        target,
      },
    ],
    items_total: 1,
  },
};

const meta = {
  title: 'CMSUI/LinksToItem',
  component: LinksToItem,
  parameters: {
    layout: 'padded',
  },
  args: {
    title: 'My page',
    relations,
    breadcrumbs: [
      { '@id': '/', title: 'Home' },
      { '@id': '/folder', title: 'Folder' },
      { '@id': '/folder/my-page', title: 'My page' },
    ],
  },
} satisfies Meta<typeof LinksToItem>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OnlyLinksInText: Story = {
  args: {
    relations: { isReferencing: relations.isReferencing },
  },
};

export const Empty: Story = {
  args: {
    relations: {},
  },
};
