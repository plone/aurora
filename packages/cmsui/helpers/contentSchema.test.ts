import { describe, expect, it } from 'vitest';
import { removeBlocksFields } from './contentSchema';

const schema = {
  title: 'Page',
  fieldsets: [
    { id: 'default', title: 'Default', fields: ['title'] },
    { id: 'layout', title: 'Layout', fields: ['blocks', 'blocks_layout'] },
  ],
  properties: {
    title: { title: 'Title', type: 'string' },
    blocks: { title: 'Blocks', widget: 'json' },
    blocks_layout: { title: 'Blocks Layout', widget: 'json' },
  },
  required: ['title', 'blocks'],
};

describe('removeBlocksFields', () => {
  it('removes the layout fieldset when the blocks fields were its only fields', () => {
    const result = removeBlocksFields(schema);

    expect(result.fieldsets).toEqual([
      { id: 'default', title: 'Default', fields: ['title'] },
    ]);
    expect(Object.keys(result.properties)).toEqual(['title']);
    expect(result.required).toEqual(['title']);
    expect(result.title).toBe('Page');
  });

  it('keeps the layout fieldset with the other fields of a behavior', () => {
    const result = removeBlocksFields({
      ...schema,
      fieldsets: [
        schema.fieldsets[0],
        {
          id: 'layout',
          title: 'Layout',
          fields: ['blocks', 'blocks_layout', 'layout_style'],
        },
      ],
      properties: {
        ...schema.properties,
        layout_style: { title: 'Style', type: 'string' },
      },
    });

    expect(result.fieldsets[1]).toEqual({
      id: 'layout',
      title: 'Layout',
      fields: ['layout_style'],
    });
    expect(Object.keys(result.properties)).toEqual(['title', 'layout_style']);
  });

  it('does not change the schema given', () => {
    const copy = structuredClone(schema);
    removeBlocksFields(schema);
    expect(schema).toEqual(copy);
  });

  it('returns a schema without blocks fields as is', () => {
    const plain = { fieldsets: schema.fieldsets.slice(0, 1), properties: {} };
    expect(removeBlocksFields(plain)).toBe(plain);
  });
});
