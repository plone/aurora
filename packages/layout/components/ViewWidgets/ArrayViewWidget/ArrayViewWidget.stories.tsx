import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrayViewWidget } from './ArrayViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/ArrayViewWidget',
  component: ArrayViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof ArrayViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: [
      { token: 'apple', title: 'Apple' },
      { token: 'banana', title: 'Banana' },
      'cherry',
    ],
  },
};
