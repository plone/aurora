import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AliasesFilters } from './AliasesFilters';

const meta = {
  title: 'CMSUI/Aliases/AliasesFilters',
  component: AliasesFilters,
  args: {
    values: { query: '', manual: '', createdBefore: '', createdAfter: '' },
    filterByDateRange: true,
    onFilter: fn(),
  },
} satisfies Meta<typeof AliasesFilters>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithFilters: Story = {
  args: {
    values: {
      query: '/news',
      manual: 'yes',
      createdBefore: '2026-12-31',
      createdAfter: '2026-01-01',
    },
  },
};

export const WithoutDateRange: Story = {
  args: { filterByDateRange: false },
};
