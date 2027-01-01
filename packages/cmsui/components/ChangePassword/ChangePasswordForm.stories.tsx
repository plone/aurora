import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChangePasswordForm } from './ChangePasswordForm';

const meta = {
  title: 'CMSUI/ChangePasswordForm',
  component: ChangePasswordForm,
  args: { username: 'jane', onSubmit: () => {} },
} satisfies Meta<typeof ChangePasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WrongPassword: Story = {
  args: {
    result: { ok: false, errors: { old_password: { code: 'wrongPassword' } } },
  },
};

export const SessionEnded: Story = {
  args: { result: { ok: false, code: 'sessionEnded' } },
};

export const Changed: Story = { args: { result: { ok: true } } };
