import type { Meta, StoryObj } from '@storybook/react-vite';
import { TitleViewWidget } from './TitleViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/TitleViewWidget',
  component: TitleViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof TitleViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'My page' },
};
