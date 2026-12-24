import type { Meta, StoryObj } from '@storybook/react-vite';
import ToolbarBackButton from './ToolbarBackButton';

const meta = {
  title: 'CMSUI/Toolbar/ToolbarBackButton',
  component: ToolbarBackButton,
  args: {
    href: '/@@controlpanel',
  },
} satisfies Meta<typeof ToolbarBackButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCustomLabel: Story = {
  args: {
    'aria-label': 'Back to the control panels',
  },
};
