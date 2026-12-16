import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Content } from '@plone/types';
import { EditorStory, page, pageSchema } from '../../testing/editorStories';
import EditForm from './EditForm';

const meta = {
  title: 'CMSUI/Editor/EditForm',
  component: EditForm,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
  args: {
    content: page,
    schema: pageSchema,
  },
  render: (args) => (
    <EditorStory>
      <EditForm {...args} />
    </EditorStory>
  ),
} satisfies Meta<typeof EditForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A Page with a document. */
export const Default: Story = {};

/** A Page without a document starts with the initial blocks of its type. */
export const WithoutDocument: Story = {
  args: {
    content: { ...page, blocks: {}, blocks_layout: { items: [] } } as Content,
    initialBlocks: [
      { type: 'title', children: [{ text: 'Welcome to Plone' }] },
      { type: 'h2', children: [{ text: 'Summary' }] },
      { type: 'p', children: [{ text: '' }] },
    ],
  },
};
