import type { Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@plone/quanta';
import { LockedReason } from './LockedReason';

const meta = {
  title: 'Control panels/Users and groups/Locked reason',
  component: LockedReason,
  args: { children: 'Only Managers can assign the Manager role.' },
} satisfies Meta<typeof LockedReason>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** With the place where it can be changed. */
export const WithLink: Story = {
  args: {
    children: (
      <>
        Inherited from <Link href="#">Reviewers</Link>.
      </>
    ),
  },
};
