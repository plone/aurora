import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { PermissionList } from './PermissionList';

const meta = {
  title: 'Control panels/Users and groups/Permission list',
  component: PermissionList,
  globals: { viewport: { value: 'mobile1' } },
  args: {
    label: 'Memberships',
    rows: [
      { id: 'anna', title: 'Anna Rossi', subtitle: 'anna', href: '#anna' },
      { id: 'bob', title: 'Bob Bianchi', subtitle: 'bob', href: '#bob' },
    ],
    columns: [
      { id: 'Editors', title: 'Editors' },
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
    empty: 'No users',
  },
} satisfies Meta<typeof PermissionList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** First the user, then a switch for each of their groups. */
export const ChooseUser: Story = {};
export const Empty: Story = { args: { rows: [], cells: [] } };
