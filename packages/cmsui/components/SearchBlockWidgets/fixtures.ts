import type { QuerystringIndexInfo } from '@plone/types';

const op = (name: string) => `plone.app.querystring.operation.${name}`;

/** Some indexes of a site, as `@querystring` has them, for tests and stories. */
export const indexes: Record<string, QuerystringIndexInfo> = {
  portal_type: {
    title: 'Type',
    enabled: true,
    operations: [op('selection.any'), op('selection.none')],
    vocabulary: 'plone.app.vocabularies.ReallyUserFriendlyTypes',
    values: {
      Document: { title: 'Page' },
      'News Item': { title: 'News Item' },
      Event: { title: 'Event' },
    },
  },
  Subject: {
    title: 'Tag',
    enabled: true,
    operations: [op('selection.any'), op('selection.all')],
    vocabulary: 'plone.app.vocabularies.Keywords',
    values: { Climate: { title: 'Climate' }, Finance: { title: 'Finance' } },
  },
  effective: {
    title: 'Effective date',
    enabled: true,
    sortable: true,
    operations: [op('date.largerThan'), op('date.between')],
    values: {},
  },
  modified: {
    title: 'Modification date',
    enabled: true,
    sortable: true,
    operations: [op('date.largerThan'), op('date.between')],
    values: {},
  },
  isFolderish: {
    title: 'Folderish',
    enabled: true,
    operations: [op('boolean.isTrue'), op('boolean.isFalse')],
    values: {},
  },
  getId: {
    title: 'Short name (id)',
    enabled: true,
    sortable: true,
    operations: [op('string.is')],
    values: {},
  },
  Title: {
    title: 'Title',
    enabled: true,
    operations: [op('string.contains')],
    values: {},
  },
  sortable_title: {
    title: 'Sortable Title',
    enabled: false,
    sortable: true,
    operations: [op('string.contains')],
    values: {},
  },
};
