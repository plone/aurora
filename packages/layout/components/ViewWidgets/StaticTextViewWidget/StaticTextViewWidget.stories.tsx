import type { Meta, StoryObj } from '@storybook/react-vite';
import { StaticTextViewWidget } from './StaticTextViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/StaticTextViewWidget',
  component: StaticTextViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof StaticTextViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: { data: '<p><em>A note about the fields.</em></p>' } },
};
