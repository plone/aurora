import type { Meta, StoryObj } from '@storybook/react-vite';
import { InheritedIcon, LockIcon } from '@plone/icons';
import { StatusChip } from './StatusChip';

const meta = {
  title: 'Control panels/Users and groups/Status chip',
  component: StatusChip,
  args: { children: 'You' },
} satisfies Meta<typeof StatusChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The ones the panel uses. */
export const All: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <StatusChip color="red">Not updated</StatusChip>
      <StatusChip>Skipped</StatusChip>
      <StatusChip color="green">Added</StatusChip>
      <StatusChip color="blue">New</StatusChip>
      <StatusChip>You</StatusChip>
      <StatusChip icon={LockIcon}>Protected</StatusChip>
      <StatusChip color="dashed" icon={InheritedIcon}>
        via Reviewers
      </StatusChip>
    </div>
  ),
};
