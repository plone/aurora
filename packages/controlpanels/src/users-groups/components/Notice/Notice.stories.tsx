import type { Meta, StoryObj } from '@storybook/react-vite';
import { Notice } from './Notice';

const meta = {
  title: 'Control panels/Users and groups/Notice',
  component: Notice,
  args: { children: 'This user is a Manager. Only Managers can change them.' },
} satisfies Meta<typeof Notice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};

/** What failed, with Plone's own message under "Details". */
export const WithDetails: Story = {
  args: {
    variant: 'error',
    children: "The user couldn't be added. Plone refused the change.",
    details: ['The login name is already in use.'],
  },
};
