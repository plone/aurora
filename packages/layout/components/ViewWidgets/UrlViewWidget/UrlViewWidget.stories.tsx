import type { Meta, StoryObj } from '@storybook/react-vite';
import { UrlViewWidget } from './UrlViewWidget';

const meta = {
  title: 'Layout/ViewWidgets/UrlViewWidget',
  component: UrlViewWidget,
  tags: ['autodocs'],
} satisfies Meta<typeof UrlViewWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { value: 'https://plone.org' },
};
