import {
  defaultValues,
  fieldControl,
  missingFields,
  termTitles,
} from './elementFields';
import type { ElementField, ElementSchema } from './types';
import elementTypes from './mock/elementTypes.json';

// The schemas of a real site.
const field = (type: string, name: string) =>
  (
    [...elementTypes.conditions, ...elementTypes.actions].find(
      (entry) => entry.id === type,
    )!.schema.properties as unknown as Record<string, ElementField>
  )[name];

describe('fieldControl', () => {
  it.each([
    ['plone.actions.Mail', 'subject', 'text'],
    ['plone.actions.Mail', 'message', 'textarea'],
    ['plone.actions.Mail', 'exclude_actor', 'boolean'],
    ['plone.actions.Copy', 'target_folder', 'folder'],
    ['plone.conditions.PortalType', 'check_types', 'multiple'],
  ])('edits %s %s with %s', (type, name, kind) => {
    expect(fieldControl(field(type, name)).kind).toBe(kind);
  });
});

describe('missingFields', () => {
  const schema = {
    fieldsets: [],
    properties: {},
    required: ['text', 'list'],
  } as ElementSchema;

  it('finds the required settings without a value', () => {
    expect(missingFields(schema, { text: ' ', list: [] })).toEqual([
      'text',
      'list',
    ]);
    expect(missingFields(schema, { text: 'a', list: ['b'] })).toEqual([]);
  });
});

it('starts with the defaults of the schema', () => {
  expect(
    defaultValues({
      fieldsets: [],
      required: [],
      properties: {
        on: { title: 'On', type: 'boolean', default: false },
        text: { title: 'Text', type: 'string' },
      },
    } as ElementSchema),
  ).toEqual({ on: false });
});

it('shows the ids of terms only when their titles repeat', () => {
  expect(
    termTitles([
      { id: 'private', title: 'Private [private]' },
      { id: 'publish', title: 'Publish [publish]' },
      { id: 'publish_internally', title: 'Publish [publish_internally]' },
    ]).map(({ title }) => title),
  ).toEqual(['Private', 'Publish [publish]', 'Publish [publish_internally]']);
});
