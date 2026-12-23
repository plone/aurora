import type { Meta, StoryObj } from '@storybook/react-vite';
import { PasswordViewWidget } from './PasswordViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/PasswordViewWidget',
  component: PasswordViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof PasswordViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'secret' },
};
