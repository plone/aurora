import type { Meta, StoryObj } from '@storybook/react-vite';
import { EditorStory, page, pageSchema } from '../../testing/editorStories';
import ContentForm from './ContentForm';
import { breadcrumbTrail } from './EditorBreadcrumbs';

const meta = {
  title: 'CMSUI/Editor/ContentForm',
  component: ContentForm,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
  args: {
    content: page,
    path: page['@id'],
    schema: pageSchema,
    breadcrumbs: breadcrumbTrail(page['@components']?.breadcrumbs, 'Home'),
    submitMethod: 'patch',
  },
  render: (args) => (
    <EditorStory>
      <ContentForm {...args} />
    </EditorStory>
  ),
} satisfies Meta<typeof ContentForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The form of an existing item: its document, and its fields under Metadata. */
export const Default: Story = {};

/** A badge after the breadcrumbs, and Cancel going elsewhere. */
export const WithBadge: Story = {
  args: {
    badge: (
      <span
        className={`
          rounded-full bg-quanta-arctic px-2.5 py-0.5 text-xs font-medium text-quanta-royal
        `}
      >
        Draft
      </span>
    ),
    cancelHref: '/news',
  },
};

/** Press Save: the server rejects the title, and the error shows on its field. */
export const ServerErrors: Story = {
  render: (args) => (
    <EditorStory
      actionData={{
        errors: { title: ['An item with this title already exists.'] },
      }}
    >
      <ContentForm {...args} />
    </EditorStory>
  ),
};
