import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmailViewWidget } from './EmailViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/EmailViewWidget',
  component: EmailViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof EmailViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'info@example.com' },
};
