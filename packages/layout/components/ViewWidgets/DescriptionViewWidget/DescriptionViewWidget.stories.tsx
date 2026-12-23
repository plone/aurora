import type { Meta, StoryObj } from '@storybook/react-vite';
import { DescriptionViewWidget } from './DescriptionViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/DescriptionViewWidget',
  component: DescriptionViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof DescriptionViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'The summary of the page, in a sentence or two.' },
};
