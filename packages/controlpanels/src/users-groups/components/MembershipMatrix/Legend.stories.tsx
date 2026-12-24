import type { Meta, StoryObj } from '@storybook/react-vite';
import { Legend } from './Legend';

const meta = {
  title: 'Control panels/Users and groups/Matrix legend',
  component: Legend,
} satisfies Meta<typeof Legend>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Memberships: Story = { args: { mode: 'groups' } };
export const Roles: Story = { args: { mode: 'roles' } };
