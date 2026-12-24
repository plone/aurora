import RelatedItems from './RelatedItems';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'RelatedItems',
  component: RelatedItems,
  tags: ['autodocs'],
} satisfies Meta<typeof RelatedItems>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args: any) => <RelatedItems {...args} />,
  args: {
    content: {
      relatedItems: [
        {
          '@id': '/travel',
          '@type': 'Document',
          title: 'Planning your trip',
        },
        {
          '@id': '/tickets',
          '@type': 'News Item',
          title: 'Tickets are on sale',
        },
      ],
    } as any,
    location: { pathname: '/' } as any,
  },
};
