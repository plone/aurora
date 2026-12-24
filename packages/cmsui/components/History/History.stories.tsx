import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { HistoryView } from './HistoryView';
import { ReviewChanges, type DiffView } from './ReviewChanges';
import { versionEntries } from './history';
import { history, node, now, page, schema } from './fixtures';

const meta = {
  title: 'CMSUI/History',
  component: HistoryView,
  parameters: { layout: 'padded' },
  args: {
    path: '/our-team',
    title: 'Our team',
    history,
    now,
    breadcrumbs: [
      { '@id': '/', title: 'Home' },
      { '@id': '/our-team', title: 'Our team' },
    ],
    onRevert: () => {},
  },
} satisfies Meta<typeof HistoryView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {};

export const Empty: Story = { args: { history: [] } };

const base = page({ title: 'Our team', description: 'Who we are' }, [
  node('a', 'p', 'We are a small team that builds websites with Plone.'),
  node('b', 'h2', 'Where we work'),
]);
const compare = page(
  { title: 'Our team in Bonn', description: 'Who we are', subjects: ['team'] },
  [
    node('a', 'p', 'We are a growing team that builds websites with Plone.'),
    node('c', 'blockquote', 'Come and visit us!'),
  ],
);

function Review({
  versions = versionEntries(history),
  same = false,
}: {
  versions?: ReturnType<typeof versionEntries>;
  same?: boolean;
}) {
  const [view, setView] = useState<DiffView>('split');
  return (
    <ReviewChanges
      title="Our team"
      versions={versions}
      comparison={
        versions.length > 1
          ? {
              base: 0,
              compare: 1,
              baseContent: base,
              compareContent: same ? base : compare,
            }
          : undefined
      }
      schema={schema}
      view={view}
      onViewChange={setView}
      onCompare={() => {}}
    />
  );
}

export const Changes: Story = { render: () => <Review /> };

export const NoDifferences: Story = { render: () => <Review same /> };

export const OneVersion: Story = {
  render: () => <Review versions={versionEntries(history).slice(-1)} />,
};
