import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AliasModal } from './AliasModal';

const meta = {
  title: 'CMSUI/Aliases/AliasModal',
  component: AliasModal,
  args: {
    isOpen: true,
    onOpenChange: fn(),
    onSubmit: fn(),
  },
} satisfies Meta<typeof AliasModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Add: Story = {};

export const Edit: Story = {
  args: { alias: { path: '/old-page', target: '/news/new-page' } },
};

export const WithError: Story = {
  args: {
    alias: { path: '/old-page', target: '/missing' },
    error: 'The provided target object does not exist.',
  },
};
