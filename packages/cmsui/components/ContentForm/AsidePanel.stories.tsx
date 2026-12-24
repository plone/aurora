import type { Meta, StoryObj } from '@storybook/react-vite';
import AsidePanel from './AsidePanel';

const meta = {
  title: 'CMSUI/Editor/AsidePanel',
  component: AsidePanel,
  tags: ['autodocs'],
  args: {
    label: 'Source',
    header: <span className="text-sm font-medium">Source</span>,
    children: (
      <p>
        Read this while you write. <a href="/news">A link</a> opens in a new
        tab.
      </p>
    ),
  },
} satisfies Meta<typeof AsidePanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** On narrow screens, it starts closed, with a button to open it. */
export const Default: Story = {};
