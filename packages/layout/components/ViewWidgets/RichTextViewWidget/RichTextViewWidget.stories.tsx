import type { Meta, StoryObj } from '@storybook/react-vite';
import { RichTextViewWidget } from './RichTextViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/RichTextViewWidget',
  component: RichTextViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof RichTextViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: {
      data: '<p>Some <strong>rich</strong> text, with <a href="https://plone.org">a link</a>.</p>',
    },
  },
};
