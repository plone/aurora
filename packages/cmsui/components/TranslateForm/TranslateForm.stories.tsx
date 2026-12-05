import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Content } from '@plone/types';
import { EditorStory, page, pageSchema } from '../../testing/editorStories';
import TranslateForm from './TranslateForm';

/** The loader's `initial`: the source's text blocks, with their text kept. */
const initial = {
  '@type': page['@type'],
  title: '',
  blocks: page.blocks,
  blocks_layout: page.blocks_layout,
} as Content;

const meta = {
  title: 'CMSUI/Editor/TranslateForm',
  component: TranslateForm,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { disable: true },
  },
  tags: ['autodocs'],
  args: {
    source: page,
    schema: pageSchema,
    initial,
    targetLanguage: 'de',
    targetRoot: '/de',
    breadcrumbs: { root: '/de', items: [] },
  },
  render: (args) => (
    <EditorStory>
      <TranslateForm {...args} />
    </EditorStory>
  ),
} satisfies Meta<typeof TranslateForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A German translation of a Page, with the English source alongside. */
export const Default: Story = {};

/** A source without a document shows its title and summary instead. */
export const SourceWithoutDocument: Story = {
  args: {
    source: { ...page, blocks: {}, blocks_layout: { items: [] } } as Content,
    initial: {
      ...initial,
      blocks: {},
      blocks_layout: { items: [] },
    } as Content,
  },
};
