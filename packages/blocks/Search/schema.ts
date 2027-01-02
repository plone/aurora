import type {
  BlockConfigBase,
  JSONSchema,
  ListingBlockFormData,
  SchemaEnhancerArgs,
  SearchBlockFormData,
} from '@plone/types';
import config from '@plone/registry';
import { composeSchema } from '@plone/helpers';
import { getListingVariation } from './views';

/**
 * The settings of the search block. Each of its widgets is a group of the
 * form, and some also write in `querystring`, which has the order and the
 * number of results.
 */
export function SearchSchema(): JSONSchema {
  return {
    title: 'Search',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: [
          'headline',
          'querystring',
          'facets',
          'sortOnOptions',
          'listingBodyTemplate',
        ],
      },
    ],
    properties: {
      headline: {
        title: 'Headline',
      },
      querystring: {
        title: 'Where to search',
        widget: 'querystring',
        usage: 'search',
      },
      facets: {
        title: 'Filters for visitors',
        widget: 'search_filters',
      },
      sortOnOptions: {
        title: 'Order',
        widget: 'search_order',
      },
      listingBodyTemplate: {
        title: 'Results',
        widget: 'search_results',
      },
    },
    required: [],
  };
}

/** What the block stores, which a variation of the listing can't replace. */
const OWN_SETTINGS = [
  '@type',
  'variation',
  'headline',
  'headlineTag',
  'querystring',
  'facets',
  'facetsTitle',
  'sortOnOptions',
  'showTotalResults',
  'listingBodyTemplate',
  'availableViews',
  'items',
  'pagination',
  'search',
];

function getListingSchema(args: SchemaEnhancerArgs): JSONSchema {
  const schema = config.blocks?.blocksConfig?.listing?.blockSchema;
  const resolved =
    typeof schema === 'function'
      ? schema({ ...args, data: args.formData } as Parameters<typeof schema>[0])
      : schema;
  return (
    resolved ?? {
      title: 'Listing',
      fieldsets: [{ id: 'default', title: 'Default', fields: [] }],
      properties: {},
      required: [],
    }
  );
}

/**
 * Adds the settings of the chosen variation of the listing after the results,
 * as Volto does: the block stores them with its own ones. The variation gets
 * the schema of a listing, and only the fields that it adds count, so it
 * can't change the ones of the Search block.
 */
export const withResultsSettings: NonNullable<
  BlockConfigBase['schemaEnhancer']
> = ({ schema, ...args }) => {
  const data = args.formData as SearchBlockFormData | undefined;
  const view = getListingVariation(data?.listingBodyTemplate);
  if (!view?.schemaEnhancer) return schema;

  const listingArgs = {
    ...args,
    formData: {
      ...data,
      '@type': 'listing',
      variation: view.id,
    } as unknown as ListingBlockFormData,
  };
  const listingSchema = getListingSchema({ ...listingArgs, schema });
  const enhanced = composeSchema(view.schemaEnhancer)({
    ...listingArgs,
    schema: listingSchema,
  });
  const isAdded = (field: string) =>
    !(field in listingSchema.properties) &&
    !(field in schema.properties) &&
    !OWN_SETTINGS.includes(field);
  const added = enhanced.fieldsets
    .map((fieldset) => ({
      ...fieldset,
      fields: fieldset.fields.filter(isAdded),
    }))
    .filter(({ fields }) => fields.length);
  const isInResults = ({ id }: { id: string }) =>
    schema.fieldsets.some((fieldset) => fieldset.id === id);
  const inResults = added.filter(isInResults).flatMap(({ fields }) => fields);

  return {
    ...schema,
    fieldsets: [
      ...schema.fieldsets.map((fieldset) => {
        const position = fieldset.fields.indexOf('listingBodyTemplate');
        return position < 0
          ? fieldset
          : {
              ...fieldset,
              fields: [
                ...fieldset.fields.slice(0, position + 1),
                ...inResults,
                ...fieldset.fields.slice(position + 1),
              ],
            };
      }),
      ...added.filter((fieldset) => !isInResults(fieldset)),
    ],
    properties: {
      ...schema.properties,
      ...Object.fromEntries(
        added.flatMap(({ fields }) =>
          fields.map((field) => [field, enhanced.properties[field]]),
        ),
      ),
    },
    required: [
      ...(schema.required ?? []),
      ...(enhanced.required ?? []).filter(isAdded),
    ],
  };
};

/** The variation is the layout, and the last field instead of the first one. */
export const withLayoutField: NonNullable<
  BlockConfigBase['schemaEnhancer']
> = ({ schema }) => {
  const [first, ...rest] = schema.fieldsets;
  if (!first?.fields.includes('variation')) return schema;
  const fields = first.fields.filter((field) => field !== 'variation');
  return {
    ...schema,
    properties: {
      ...schema.properties,
      variation: { ...schema.properties.variation, title: 'Layout' },
    },
    fieldsets: [{ ...first, fields: [...fields, 'variation'] }, ...rest],
  };
};
