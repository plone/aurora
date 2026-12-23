import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { AliasesTable, type PageSize } from './AliasesTable';
import type { Alias } from './types';

const aliases: Alias[] = Array.from({ length: 23 }, (_, index) => ({
  path: `/old-section/page-${index + 1}`,
  'redirect-to':
    index % 4 === 0 ? '/https://plone.org' : `/news/article-${index + 1}`,
  datetime: new Date(Date.UTC(2026, 10, 30 - index, 9, 30)).toISOString(),
  manual: index % 3 !== 0,
}));

const meta = {
  title: 'CMSUI/Aliases/AliasesTable',
  component: AliasesTable,
  args: {
    aliases: aliases.slice(0, 10),
    total: aliases.length,
    page: 0,
    pageSize: 10,
    onPageChange: fn(),
    onPageSizeChange: fn(),
    onEdit: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof AliasesTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Render(args) {
    const [page, setPage] = useState(0);
    const [pageSize, setPageSize] = useState<PageSize>(10);
    const shown = pageSize
      ? aliases.slice(page * pageSize, (page + 1) * pageSize)
      : aliases;
    return (
      <AliasesTable
        {...args}
        aliases={shown}
        page={page}
        pageSize={pageSize}
        onPageChange={(next) => {
          setPage(next);
          args.onPageChange(next);
        }}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
          args.onPageSizeChange(size);
        }}
      />
    );
  },
};

export const Removing: Story = {
  args: { isRemoving: true },
};

export const Empty: Story = {
  args: { aliases: [], total: 0 },
};

export const NoMatches: Story = {
  args: { aliases: [], total: 0, onClearFilters: fn() },
};
