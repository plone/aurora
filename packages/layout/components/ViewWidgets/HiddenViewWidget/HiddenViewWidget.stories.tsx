import type { Meta, StoryObj } from '@storybook/react-vite';
import { HiddenViewWidget } from './HiddenViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/HiddenViewWidget',
  component: HiddenViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof HiddenViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'hidden' },
};
