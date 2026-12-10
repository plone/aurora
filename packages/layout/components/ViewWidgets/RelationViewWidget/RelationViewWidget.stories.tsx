import type { Meta, StoryObj } from '@storybook/react-vite';
import { RelationViewWidget } from './RelationViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/RelationViewWidget',
  component: RelationViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof RelationViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: {
      '@id': '/en/a',
      '@type': 'Document',
      title: 'Page A',
      description: 'The first page.',
    },
  },
};
