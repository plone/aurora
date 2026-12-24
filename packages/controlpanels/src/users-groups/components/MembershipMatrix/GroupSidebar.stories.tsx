import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { GroupSidebar } from './GroupSidebar';

const meta = {
  title: 'Control panels/Users and groups/Group sidebar',
  component: GroupSidebar,
  decorators: [withUsersGroupsMockDriver],
  args: { value: undefined, onChange: () => {} },
  render: function Sidebar(args) {
    const [value, setValue] = useState(args.value);
    return <GroupSidebar {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof GroupSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: 'Editors',
    groups: [
      { id: 'Administrators', title: 'Administrators', memberCount: 1 },
      { id: 'Editors', title: 'Editors', memberCount: 12 },
      { id: 'Newsroom', title: 'Newsroom', memberCount: 3 },
    ],
  },
};

/** With many groups, they are searched instead. */
export const ManyGroups: Story = {};
