import type { Meta, StoryObj } from '@storybook/react-vite';
import LockedNotice from './LockedNotice';

const meta = {
  title: 'CMSUI/ContentLock',
  component: LockedNotice,
  args: {
    title: 'My page',
    path: '/my-page',
    holder: {
      name: 'Jane Doe',
      date: '2026-12-30T10:00:00+00:00',
      stealable: true,
    },
    onUnlock: async (): Promise<boolean> => true,
  },
} satisfies Meta<typeof LockedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Locked: Story = {};

/** The backend doesn't let the user take the lock. */
export const NotStealable: Story = {
  args: { holder: { ...meta.args.holder, stealable: false } },
};

export const UnlockFails: Story = {
  args: { onUnlock: async () => false },
};
