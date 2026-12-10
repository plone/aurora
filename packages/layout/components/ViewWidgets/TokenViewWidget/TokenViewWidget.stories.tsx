import type { Meta, StoryObj } from '@storybook/react-vite';
import { TokenViewWidget } from './TokenViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/TokenViewWidget',
  component: TokenViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof TokenViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: ['data', 'open data', 'statistics'] },
};
