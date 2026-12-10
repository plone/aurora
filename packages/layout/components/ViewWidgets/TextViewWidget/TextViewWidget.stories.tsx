import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextViewWidget } from './TextViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/TextViewWidget',
  component: TextViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof TextViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'A line of text.\nAnd a second line.' },
};
