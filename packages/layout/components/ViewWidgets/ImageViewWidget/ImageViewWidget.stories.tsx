import type { Meta, StoryObj } from '@storybook/react-vite';
import { ImageViewWidget } from './ImageViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/ImageViewWidget',
  component: ImageViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof ImageViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: {
      download: 'https://picsum.photos/id/1015/600/400',
      size: 60000,
      'content-type': 'image/jpeg',
    },
  },
};
