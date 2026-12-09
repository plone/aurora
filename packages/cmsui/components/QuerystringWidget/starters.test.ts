import { describe, expect, it } from 'vitest';
import { availableStarters } from './starters';
import type { FieldMetadata, SortField } from './QuerystringWidgetContext';

const OPERATION = 'plone.app.querystring.operation';

const path: FieldMetadata = {
  name: 'path',
  title: 'Location',
  operators: [
    {
      value: `${OPERATION}.string.relativePath`,
      label: 'Relative path',
      widget: 'RelativePathWidget',
    },
  ],
};
const portalType = (types: string[]): FieldMetadata => ({
  name: 'portal_type',
  title: 'Type',
  operators: [
    {
      value: `${OPERATION}.selection.any`,
      label: 'Matches any of',
      widget: 'MultipleSelectionWidget',
    },
  ],
  valueType: 'select',
  valueOptions: types.map((type) => ({ value: type, label: type })),
});
const start: FieldMetadata = {
  name: 'start',
  title: 'Event start date',
  operators: [
    {
      value: `${OPERATION}.date.afterToday`,
      label: 'After today',
      widget: null,
    },
  ],
  valueType: 'date',
};
const sortFields: SortField[] = [
  { value: 'effective', label: 'Effective date', isDate: true },
  { value: 'start', label: 'Event start date', isDate: true },
  { value: 'getObjPositionInParent', label: 'Order in folder' },
];

const ids = (fields: FieldMetadata[], sorts = sortFields) =>
  availableStarters(fields, sorts).map((starter) => starter.id);

describe('availableStarters', () => {
  it('offers every starter on a site with pages, news and events', () => {
    expect(ids([path, portalType(['News Item', 'Event']), start])).toEqual([
      'here',
      'news',
      'events',
    ]);
  });

  it('leaves out the starters of the types the site has not', () => {
    expect(ids([path, portalType(['Document']), start])).toEqual(['here']);
  });

  it('leaves out "Upcoming events" without the start index', () => {
    expect(ids([path, portalType(['News Item', 'Event'])])).toEqual([
      'here',
      'news',
    ]);
  });

  it('drops a sort the site cannot do, and keeps the starter', () => {
    const [news] = availableStarters([portalType(['News Item'])], []);
    expect(news.id).toBe('news');
    expect(news.value.sort_on).toBeUndefined();
    expect(news.value.query).toHaveLength(1);
  });
});
