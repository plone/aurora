import type { Meta, StoryObj } from '@storybook/react-vite';
import { RoleBadge } from './RoleBadge';

const base = {
  role: 'Editor',
  direct: false,
  inheritedFrom: [],
  uncertain: true,
  sourceNotReported: false,
};

const meta = {
  title: 'Control panels/Users and groups/Role badge',
  component: RoleBadge,
  args: { title: 'Editor', assignment: base },
} satisfies Meta<typeof RoleBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Assigned to the user. */
export const Direct: Story = {
  args: { assignment: { ...base, direct: true, uncertain: false } },
};

/** From a group, which the tooltip and the accessible name say. */
export const Inherited: Story = {
  args: {
    assignment: {
      ...base,
      inheritedFrom: [{ id: 'Editors', title: 'Editors' }],
    },
  },
};

/** From a group, written out: for touch screens. */
export const InheritedWithSource: Story = {
  args: { ...Inherited.args, showSource: true },
};

/** Plone doesn't say where it comes from (plone/plone.restapi#2106). */
export const SourceNotReported: Story = {
  args: { assignment: { ...base, sourceNotReported: true } },
};

/** The groups' roles weren't loaded, so nothing says where it comes from. */
export const Unresolved: Story = {};
