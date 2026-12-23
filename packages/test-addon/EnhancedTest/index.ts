import { composeSchema } from '@plone/helpers';
import type {
  BlockConfigBase,
  JSONSchema,
  SchemaEnhancerArgs,
} from '@plone/types';
import EnhancedTestView from './EnhancedTestView';

const addField =
  (name: string, field: Record<string, unknown>) =>
  ({ schema }: SchemaEnhancerArgs) => {
    schema.fieldsets[0].fields.push(name);
    schema.properties[name] = field;
    return schema;
  };

/** The definitions of the `testTone` style field that `addTone` adds. */
export const TEST_TONES = [
  { name: 'calm', label: 'Calm', style: { '--test-tone': 'blue' } },
  { name: 'loud', label: 'Loud', style: { '--test-tone': 'red' } },
];

/** A schema enhancer that adds a style field, for any block. */
export const addTone = addField('testTone', {
  title: 'Tone',
  default: 'calm',
  choices: TEST_TONES.map(({ name, label }) => [name, label]),
  styleField: true,
});

/**
 * A block whose fields all come from schema enhancers: its own, and the one
 * of its second variation. It's restricted, so it never shows in the block
 * chooser: the tests create it in the page's data.
 */
const EnhancedTestBlockInfo = {
  id: 'enhancedTest',
  title: 'Enhanced test',
  view: EnhancedTestView,
  edit: EnhancedTestView,
  category: 'common',
  restricted: true,
  blockSchema: {
    title: 'Enhanced test',
    fieldsets: [{ id: 'default', title: 'Default', fields: [] }],
    properties: {},
    required: [],
  } as JSONSchema,
  schemaEnhancer: composeSchema(
    addField('credit', { title: 'Credit' }),
    addTone,
  ),
  variations: [
    { id: 'plain', title: 'Plain', isDefault: true },
    {
      id: 'cards',
      title: 'Cards',
      schemaEnhancer: addField('columns', { title: 'Columns' }),
    },
  ],
} satisfies Partial<BlockConfigBase>;

export default EnhancedTestBlockInfo;
