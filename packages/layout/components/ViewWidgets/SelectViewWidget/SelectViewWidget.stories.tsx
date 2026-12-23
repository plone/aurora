import type { Meta, StoryObj } from '@storybook/react-vite';
import { SelectViewWidget } from './SelectViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/SelectViewWidget',
  component: SelectViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof SelectViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: { token: 'red', title: 'Red' } },
};
