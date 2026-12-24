import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { UploadAliasesModal } from './UploadAliasesModal';

const meta = {
  title: 'CMSUI/Aliases/UploadAliasesModal',
  component: UploadAliasesModal,
  args: {
    isOpen: true,
    onOpenChange: fn(),
    onUpload: fn(),
  },
} satisfies Meta<typeof UploadAliasesModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithErrors: Story = {
  args: {
    error: 'Found 2 errors in CSV file.',
    csvErrors: [
      {
        line_number: 2,
        line: '/csv-alias-2,/does-not-exist',
        message: 'The provided target object does not exist.',
      },
      {
        line_number: 3,
        line: 'badline',
        message: 'Each line must have 2 or more columns.',
      },
    ],
  },
};
