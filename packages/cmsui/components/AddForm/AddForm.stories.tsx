import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  EditorStory,
  newsBreadcrumbs,
  pageSchema,
} from '../../testing/editorStories';
import AddForm from './AddForm';

const meta = {
  title: 'CMSUI/Editor/AddForm',
  component: AddForm,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
  args: {
    type: 'Document',
    schema: pageSchema,
    path: '/news',
    breadcrumbs: newsBreadcrumbs,
  },
  render: (args) => (
    <EditorStory>
      <AddForm {...args} />
    </EditorStory>
  ),
} satisfies Meta<typeof AddForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A new Page in `/news`, starting with the editor's default document. */
export const Default: Story = {};

/** A new Page that starts with the initial blocks configured for its type. */
export const WithInitialBlocks: Story = {
  args: {
    initialBlocks: [
      { type: 'title', children: [{ text: '' }] },
      { type: 'h2', children: [{ text: 'Summary' }] },
      { type: 'p', children: [{ text: '' }] },
    ],
  },
};
