import { describe, expect, it, vi } from 'vitest';
import type { BlockConfigBase, JSONSchema } from '@plone/types';
import {
  applySchemaEnhancer,
  composeSchema,
  isBlockRestricted,
  resolveBlockVariation,
  withVariationField,
} from './blocks';

const schema = (): JSONSchema =>
  ({
    title: 'Block',
    fieldsets: [{ id: 'default', title: 'Default', fields: ['url'] }],
    properties: { url: { title: 'URL' } },
    required: [],
  }) as unknown as JSONSchema;

const addField =
  (name: string) =>
  ({ schema }: { schema: JSONSchema }) => {
    (schema as any).fieldsets[0].fields.push(name);
    (schema as any).properties[name] = { title: name };
    return schema;
  };

describe('isBlockRestricted', () => {
  it('reads a boolean', () => {
    expect(isBlockRestricted({ restricted: true })).toBe(true);
    expect(isBlockRestricted({ restricted: false })).toBe(false);
    expect(isBlockRestricted({} as any)).toBe(false);
  });

  it('calls a function with the context and the block', () => {
    const restricted = vi.fn(({ contentType }) => contentType === 'Event');
    const block = { id: 'teaser', restricted };
    const context = {
      properties: { '@id': '/page' } as any,
      navRoot: { '@id': '/' } as any,
      contentType: 'Event',
      user: { id: 'admin' } as any,
    };

    expect(isBlockRestricted(block, context)).toBe(true);
    expect(restricted).toHaveBeenCalledWith({ ...context, block });
    expect(isBlockRestricted(block, { contentType: 'Document' })).toBe(false);
  });
});

describe('applySchemaEnhancer', () => {
  it('returns the schema when the block has no enhancers', () => {
    const original = schema();
    const result = applySchemaEnhancer({
      schema: original,
      formData: { '@type': 'image' },
      blocksConfig: { image: { id: 'image' } as BlockConfigBase },
    });
    expect(result).toBe(original);
  });

  it("applies the block's schemaEnhancer to a copy", () => {
    const original = schema();
    const result = applySchemaEnhancer({
      schema: original,
      formData: { '@type': 'image' },
      blocksConfig: {
        image: { id: 'image', schemaEnhancer: addField('alt') } as any,
      },
    });
    expect((result as any).fieldsets[0].fields).toEqual(['url', 'alt']);
    expect((original as any).fieldsets[0].fields).toEqual(['url']);
  });

  it('applies the selected variation, then the block enhancer', () => {
    const blocksConfig = {
      listing: {
        id: 'listing',
        variations: [
          { id: 'default', title: 'Default', isDefault: true },
          {
            id: 'summary',
            title: 'Summary',
            schemaEnhancer: addField('summary'),
          },
        ],
        schemaEnhancer: addField('headline'),
      } as any,
    };

    const summary = applySchemaEnhancer({
      schema: schema(),
      formData: { '@type': 'listing', variation: 'summary' },
      blocksConfig,
    });
    expect((summary as any).fieldsets[0].fields).toEqual([
      'url',
      'summary',
      'headline',
    ]);

    const fallback = applySchemaEnhancer({
      schema: schema(),
      formData: { '@type': 'listing', variation: 'unknown' },
      blocksConfig,
    });
    expect((fallback as any).fieldsets[0].fields).toEqual(['url', 'headline']);
  });

  it('uses the default variation when none is selected', () => {
    const result = applySchemaEnhancer({
      schema: schema(),
      formData: { '@type': 'listing' },
      blocksConfig: {
        listing: {
          id: 'listing',
          variations: [
            {
              id: 'grid',
              title: 'Grid',
              isDefault: true,
              schemaEnhancer: addField('columns'),
            },
          ],
        } as any,
      },
    });
    expect((result as any).fieldsets[0].fields).toEqual(['url', 'columns']);
  });

  it('keeps functions in the schema', () => {
    const validator = () => null;
    const original = schema();
    (original as any).properties.url.validator = validator;
    const result = applySchemaEnhancer({
      schema: original,
      formData: { '@type': 'image' },
      blocksConfig: {
        image: { id: 'image', schemaEnhancer: addField('alt') } as any,
      },
    });
    expect((result as any).properties.url.validator).toBe(validator);
  });
});

describe('resolveBlockVariation', () => {
  const variations = [
    { id: 'summary', title: 'Summary' },
    { id: 'default', title: 'Default', isDefault: true },
  ];

  it('is the one the block selects', () => {
    expect(
      resolveBlockVariation({ variations }, { variation: 'summary' }),
    ).toBe(variations[0]);
  });

  it.each([{}, { variation: 'unknown' }, { variation: null }, undefined])(
    'is the default one for %o',
    (data) => {
      expect(resolveBlockVariation({ variations }, data)).toBe(variations[1]);
    },
  );

  it('is undefined without variations, or without a default one', () => {
    expect(resolveBlockVariation({}, {})).toBeUndefined();
    expect(resolveBlockVariation(undefined, {})).toBeUndefined();
    expect(
      resolveBlockVariation({ variations: [variations[0]] }, {}),
    ).toBeUndefined();
  });
});

describe('withVariationField', () => {
  const variations = [
    { id: 'default', title: 'Default', isDefault: true },
    { id: 'summary', title: 'Summary' },
  ];

  it('adds the field first, with the default variation as its default', () => {
    const original = schema();
    const result = withVariationField(original, variations, 'Variante');
    expect(result.fieldsets[0].fields).toEqual(['variation', 'url']);
    expect(result.properties.variation).toEqual({
      title: 'Variante',
      choices: [
        ['default', 'Default'],
        ['summary', 'Summary'],
      ],
      noValueOption: false,
      default: 'default',
    });
    expect(original).toEqual(schema());
  });

  it('needs more than one variation', () => {
    const original = schema();
    expect(withVariationField(original, undefined)).toBe(original);
    expect(withVariationField(original, [variations[0]])).toBe(original);
  });

  it("keeps the schema's own field", () => {
    const own = schema();
    own.properties.variation = { title: 'Own' };
    expect(withVariationField(own, variations)).toBe(own);
  });

  it('gives a schema without fieldsets one', () => {
    const result = withVariationField(
      { ...schema(), fieldsets: [] },
      variations,
    );
    expect(result.fieldsets.map(({ fields }) => fields)).toEqual([
      ['variation'],
    ]);
  });
});

describe('composeSchema', () => {
  it('applies the enhancers in order, to a copy', () => {
    const original = schema();
    const enhancer = composeSchema(
      undefined,
      addField('first'),
      composeSchema(addField('second'), addField('third')),
    );
    const args = { formData: { '@type': 'image' }, contentType: 'Document' };
    expect(
      enhancer({ schema: original, ...args } as any).fieldsets[0].fields,
    ).toEqual(['url', 'first', 'second', 'third']);
    expect(original).toEqual(schema());
  });

  it('gives each one the same arguments', () => {
    const first = vi.fn(({ schema }) => schema);
    const second = vi.fn(({ schema }) => schema);
    const t = (key: string) => key;
    composeSchema(first, second)({ schema: schema(), contentType: 'Event', t });
    for (const enhancer of [first, second]) {
      expect(enhancer).toHaveBeenCalledWith({
        schema: schema(),
        contentType: 'Event',
        t,
      });
    }
  });

  it('keeps the schema when an enhancer returns nothing', () => {
    expect(
      composeSchema((() => undefined) as any)({ schema: schema() }),
    ).toEqual(schema());
  });
});
