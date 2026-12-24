import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { RolesField } from './RolesField';

const option = {
  isSelected: false,
  isDisabled: false,
  inheritedFrom: [],
  sourceNotReported: false,
};

const meta = {
  title: 'Control panels/Users and groups/Roles field',
  component: RolesField,
  args: {
    roleTitle: (id) => id,
    onChange: action('change'),
    options: [
      { ...option, id: 'Reviewer', isSelected: true },
      {
        ...option,
        id: 'Editor',
        isSelected: true,
        isDisabled: true,
        reason: 'uncertainRole',
        inheritedFrom: [{ id: 'Editors', title: 'Editors' }],
      },
      { ...option, id: 'Manager', isDisabled: true, reason: 'managerOnly' },
      { ...option, id: 'Contributor' },
    ],
  },
} satisfies Meta<typeof RolesField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A role of the user, one from a group, one the viewer can't give, and one they don't have. */
export const Default: Story = {};

export const Disabled: Story = { args: { isDisabled: true } };
