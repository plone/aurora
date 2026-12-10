import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateViewWidget } from './DateViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/DateViewWidget',
  component: DateViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof DateViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: '2026-12-01' },
};
