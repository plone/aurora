import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { buildGroupIndex } from '../../groupGraph';
import type { GroupNode } from '../../types';
import { withEdit } from '../../userForm';
import { GroupsField } from './GroupsField';

const group = (
  id: string,
  roles: string[] = [],
  memberGroups: string[] = [],
): GroupNode => ({
  id,
  title: id,
  roles,
  memberGroups,
  memberCount: 0,
  isSpecial: false,
});

const meta = {
  title: 'Control panels/Users and groups/Groups field',
  component: GroupsField,
  args: {
    groups: ['Newsroom', 'Press office', 'Editors', 'Reviewers'],
    edits: {},
    onChange: () => {},
    userId: 'bob',
    viewer: { id: 'sara', roles: ['Site Administrator'], groups: [] },
    index: buildGroupIndex([
      group('Administrators', ['Manager']),
      group('Editors', ['Editor'], ['Press office']),
      group('Press office', ['Editor'], ['Newsroom']),
      group('Newsroom', ['Editor']),
      group('Reviewers', ['Reviewer']),
      group('Translators'),
    ]),
  },
  render: function Render(args) {
    const [edits, setEdits] = useState(args.edits);
    return (
      <div className="max-w-md">
        <GroupsField
          {...args}
          edits={edits}
          onChange={(id, isMember) =>
            setEdits((current) =>
              withEdit(current, id, isMember, args.groups.includes(id)),
            )
          }
        />
      </div>
    );
  },
} satisfies Meta<typeof GroupsField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Direct groups, and the ones reached through them. */
export const Default: Story = {};

/** Changes wait for the form to be saved. */
export const WithChanges: Story = {
  args: { edits: { Reviewers: false, Translators: true } },
};

export const Disabled: Story = { args: { isDisabled: true } };
