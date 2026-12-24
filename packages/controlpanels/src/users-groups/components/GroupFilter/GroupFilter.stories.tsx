import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { withUsersGroupsMockDriver } from '../../stories/decorators';
import { GroupFilter } from './GroupFilter';

const meta = {
  title: 'Control panels/Users and groups/Group filter',
  component: GroupFilter,
  decorators: [withUsersGroupsMockDriver],
  args: { value: undefined, onChange: () => {} },
  render: function Filter(args) {
    const [value, setValue] = useState(args.value);
    return <GroupFilter {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof GroupFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    groups: [
      { id: 'Editors', title: 'Editors' },
      { id: 'Newsroom', title: 'Newsroom' },
    ],
  },
};

/** With many groups, they are searched instead. */
export const ManyGroups: Story = {};
