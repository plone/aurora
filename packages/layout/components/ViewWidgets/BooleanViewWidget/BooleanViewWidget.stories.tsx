import type { Meta, StoryObj } from '@storybook/react-vite';
import { BooleanViewWidget } from './BooleanViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/BooleanViewWidget',
  component: BooleanViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof BooleanViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Yes: Story = {
  args: { value: true },
};

export const No: Story = {
  args: { value: false },
};
