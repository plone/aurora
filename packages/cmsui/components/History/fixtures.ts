import type { Content, GetHistoryResponse } from '@plone/types';
import type { VersionSchema } from './compareVersions';

const actor = (id: string, fullname: string) => ({
  '@id': `/@users/${id}`,
  id,
  fullname,
  username: id,
});

const edit = (
  version: number,
  time: string,
  comments: string,
  who = actor('jane', 'Jane Editor'),
) => ({
  '@id': `/our-team/@history/${version}`,
  action: 'Edited',
  actor: who,
  comments,
  may_revert: true,
  time,
  transition_title: 'Edited',
  type: 'versioning',
  version,
});

/** A page that was created, published and edited twice. */
export const history: GetHistoryResponse = [
  edit(2, '2026-06-10T11:58:00+00:00', ''),
  edit(1, '2026-06-09T19:00:00+00:00', 'Updated the introduction'),
  {
    action: 'publish',
    actor: actor('admin', ''),
    comments: '',
    review_state: 'published',
    state_title: 'Published',
    time: '2026-06-06T12:00:00+00:00',
    transition_title: 'Publish',
    type: 'workflow',
  },
  edit(0, '2026-06-05T12:00:01+00:00', 'Initial version'),
  {
    action: 'Create',
    actor: actor('jane', 'Jane Editor'),
    comments: '',
    review_state: 'private',
    state_title: 'Private',
    time: '2026-06-05T12:00:00+00:00',
    transition_title: 'Create',
    type: 'workflow',
  },
];

export const now = '2026-06-10T12:00:00+00:00';

export const schema = {
  fieldsets: [
    { fields: ['title', 'description', 'subjects', 'blocks', 'changeNote'] },
    { fields: ['effective', 'exclude_from_nav', 'text', 'image'] },
  ],
  properties: {
    title: { title: 'Title' },
    description: { title: 'Summary', widget: 'textarea' },
    subjects: { title: 'Tags', type: 'array' },
    changeNote: { title: 'Change Note' },
    effective: { title: 'Publishing Date', widget: 'datetime' },
    exclude_from_nav: { title: 'Exclude from navigation', type: 'boolean' },
    text: { title: 'Text', widget: 'richtext' },
    image: { title: 'Image' },
  },
} as unknown as VersionSchema;

export const page = (
  fields: Record<string, unknown>,
  nodes: Record<string, unknown>[] = [],
) =>
  ({
    ...fields,
    blocks: { main: { '@type': 'plate', value: nodes } },
    blocks_layout: { items: ['main'] },
  }) as unknown as Content;

export const node = (id: string, type: string, text: string) => ({
  id,
  type,
  children: [{ text }],
});
