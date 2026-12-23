import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileViewWidget } from './FileViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/FileViewWidget',
  component: FileViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof FileViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: {
      download: '/en/report/@@download/file',
      filename: 'report.pdf',
      size: 204800,
      'content-type': 'application/pdf',
    },
  },
};
