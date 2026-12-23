import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { PermissionGrid } from './PermissionGrid';

const meta = {
  title: 'Control panels/Users and groups/Permission grid',
  component: PermissionGrid,
  args: {
    label: 'Memberships',
    rowsLabel: 'Name',
    rows: [
      { id: 'anna', title: 'Anna Rossi', subtitle: 'anna', href: '#anna' },
      { id: 'bob', title: 'Bob Bianchi', subtitle: 'bob', href: '#bob' },
    ],
    columns: [
      {
        id: 'Editors',
        title: 'Editors',
        actionsLabel: 'Actions for Editors',
        actions: [{ id: 'add', label: 'Add all listed users…' }],
      },
      { id: 'Press', title: 'Press office' },
      { id: 'Reviewers', title: 'Reviewers' },
    ],
    cells: [
      [
        { isChecked: true },
        { isChecked: false },
        { isChecked: true, status: 'saving', note: 'Saving…' },
      ],
      [
        {
          isChecked: true,
          isLocked: true,
          isInherited: true,
          note: 'Member through Press office: remove them from there.',
        },
        { isChecked: true },
        {
          isChecked: false,
          status: 'failed',
          note: "Bob Bianchi couldn't be added to Reviewers.",
        },
      ],
    ],
    onToggle: action('toggle'),
    onAction: action('action'),
    empty: 'No users',
  },
} satisfies Meta<typeof PermissionGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Free, saving, locked and failed cells. */
export const States: Story = {};
export const Empty: Story = { args: { rows: [], cells: [] } };
