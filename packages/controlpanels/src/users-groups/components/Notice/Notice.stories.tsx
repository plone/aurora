import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { Button } from '@plone/quanta';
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

/** Why something is locked. */
export const Neutral: Story = {
  args: { variant: 'neutral', title: 'Read-only for you' },
};

/** The outcome in the title, with something to do about it. */
export const WithActions: Story = {
  args: {
    variant: 'warning',
    title: 'User created. Not added to: Administrators',
    children: 'Try again in their sheet, or ask a Manager.',
    actions: (
      <Button size="S" accent>
        Open Mia Wolf
      </Button>
    ),
    onDismiss: action('dismiss'),
  },
};
