import { describe, expect, it } from 'vitest';
import { TeaserSchema } from './schema';

describe('TeaserSchema', () => {
  it('offers the position of the image once a target is set', () => {
    expect(TeaserSchema().fieldsets[0].fields).not.toContain('align');

    const schema = TeaserSchema({
      formData: { '@type': 'teaser', href: [{ '@id': '/news/item' }] },
    });

    expect(schema.fieldsets[0].fields).toContain('align');
    expect(schema.properties.align).toMatchObject({
      title: 'Image position',
      widget: 'align',
      default: 'left',
      actions: ['left', 'right', 'center'],
      styleField: true,
    });
  });
});
