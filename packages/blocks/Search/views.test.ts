import { beforeEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import { applySchemaEnhancer, withVariationField } from '@plone/helpers';
import type {
  BlockExtension,
  BlocksConfig,
  JSONSchema,
  SearchBlockFormData,
} from '@plone/types';
import ListingBlockInfo from '../Listing';
import SearchBlockInfo from './index';
import { getOtherViews, getViews, getViewTitle } from './views';

/** A variation with settings, one of which the Search block also has. */
const cards: BlockExtension = {
  id: 'cards',
  title: 'Cards',
  schemaEnhancer: ({ schema, formData }) => {
    schema.fieldsets[0].fields.push('columns', 'facetsTitle', 'headlineTag');
    schema.properties.columns = { title: 'Columns', type: 'integer' };
    schema.properties.facetsTitle = { title: 'Clash' };
    schema.properties.headlineTag = { title: 'Clash' };
    schema.properties.headline.title = 'Clash';
    schema.required.push('columns');
    if ((formData as any).columns > 2) {
      schema.fieldsets.push({ id: 'many', title: 'Many', fields: ['gap'] });
      schema.properties.gap = { title: 'Gap' };
    }
    return schema;
  },
};

beforeEach(() => {
  config.set('blocks', {
    blocksConfig: {
      search: SearchBlockInfo,
      listing: {
        ...ListingBlockInfo,
        variations: [...ListingBlockInfo.variations, cards],
      },
    },
  } as unknown as BlocksConfig);
});

describe('getViews', () => {
  const ids = (data: Parameters<typeof getViews>[0]) =>
    getViews(data).map(({ id }) => id);

  it('starts with the view of the block', () => {
    expect(
      ids({
        listingBodyTemplate: 'summary',
        availableViews: ['default', 'summary', 'default'],
      }),
    ).toEqual(['summary', 'default']);
    expect(ids({ availableViews: ['summary'] })).toEqual([
      'default',
      'summary',
    ]);
    expect(getOtherViews(getViews({ availableViews: ['summary'] }))).toEqual([
      'summary',
    ]);
  });

  it('has none without two that the site has', () => {
    expect(ids({})).toEqual([]);
    expect(ids({ availableViews: ['default'] })).toEqual([]);
    expect(ids({ availableViews: ['gone'] })).toEqual([]);
    expect(
      ids({ listingBodyTemplate: 'gone', availableViews: ['gone', 'summary'] }),
    ).toEqual(['default', 'summary']);
  });
});

it('translates the names, with the title of the variation without one', () => {
  const t = (_key: string, options?: Record<string, unknown>) =>
    String(options?.defaultValue);
  expect(getViewTitle(cards, t)).toBe('Cards');
});

describe('the settings of a variation of the listing', () => {
  const getSchema = (
    data: Partial<SearchBlockFormData> & { columns?: number },
  ) =>
    applySchemaEnhancer({
      schema: withVariationField(
        SearchBlockInfo.blockSchema() as JSONSchema,
        SearchBlockInfo.variations as BlockExtension[],
      ),
      formData: { '@type': 'search', ...data } as SearchBlockFormData,
      blocksConfig: { search: SearchBlockInfo as any },
    });
  const own = [
    'headline',
    'querystring',
    'facets',
    'sortOnOptions',
    'listingBodyTemplate',
  ];

  it('are none for a variation without them', () => {
    expect(getSchema({}).fieldsets[0].fields).toEqual([...own, 'variation']);
  });

  it('come after the results, and leave the ones of the block', () => {
    const schema = getSchema({ listingBodyTemplate: 'cards' });
    expect(schema.fieldsets).toHaveLength(1);
    expect(schema.fieldsets[0].fields).toEqual([
      ...own,
      'columns',
      'variation',
    ]);
    expect(schema.properties.headline.title).toBe('Headline');
    expect(schema.properties).not.toHaveProperty('facetsTitle');
    expect(schema.properties).not.toHaveProperty('headlineTag');
    expect(schema.required).toEqual(['columns']);
  });

  it('follow the data of the block', () => {
    const schema = getSchema({ listingBodyTemplate: 'cards', columns: 3 });
    expect(schema.fieldsets.at(-1)).toMatchObject({
      id: 'many',
      fields: ['gap'],
    });
    expect(schema.properties.gap).toEqual({ title: 'Gap' });
  });
});
