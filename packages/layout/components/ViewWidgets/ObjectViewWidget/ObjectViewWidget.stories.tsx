import type { Meta, StoryObj } from '@storybook/react-vite';
import { ObjectViewWidget } from './ObjectViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/ObjectViewWidget',
  component: ObjectViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof ObjectViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: { a: 1 } },
};
