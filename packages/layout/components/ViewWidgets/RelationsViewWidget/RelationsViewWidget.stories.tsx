import type { Meta, StoryObj } from '@storybook/react-vite';
import { RelationsViewWidget } from './RelationsViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/RelationsViewWidget',
  component: RelationsViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof RelationsViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: [
      { '@id': '/en/a', '@type': 'Document', title: 'Page A' },
      { '@id': '/en/b', '@type': 'News Item', title: 'News B' },
    ],
  },
};
