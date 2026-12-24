import type { Meta, StoryObj } from '@storybook/react-vite';
import { messages } from '../../messages';
import { GroupLinks } from './GroupLinks';

const meta = {
  title: 'Control panels/Users and groups/Group links',
  component: GroupLinks,
  args: {
    message: messages.reasonInheritedRole,
    groups: [
      { id: 'Editors', title: 'Editors' },
      { id: 'Press', title: 'Press office' },
    ],
    hrefOf: (id) => `#${id}`,
  },
} satisfies Meta<typeof GroupLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** In a dialog, where a link would leave a form half filled in. */
export const WithoutLinks: Story = { args: { hrefOf: undefined } };
