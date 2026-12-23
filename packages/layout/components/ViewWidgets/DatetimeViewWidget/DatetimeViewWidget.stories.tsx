import type { Meta, StoryObj } from '@storybook/react-vite';
import { DatetimeViewWidget } from './DatetimeViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/DatetimeViewWidget',
  component: DatetimeViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof DatetimeViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: '2026-12-01T10:00:00Z' },
};
