import { applySchemaEnhancer } from '@plone/helpers';
import {
  diffText,
  type DiffPart,
  type DescribeDiff,
} from '@plone/plate/components/diff';
import type { Value } from '@plone/plate/components/editor';
import { MAIN_REGION } from '@plone/plate/constants';
import type {
  BlockConfigBase,
  BlocksFormData,
  Content,
  FieldSchema,
} from '@plone/types';

/** A field that isn't the same in both versions. */
export type Change = {
  key: string;
  label: string;
  kind: 'added' | 'removed' | 'changed';
  /**
   * The text of both versions. Not set when the text is the same, and only
   * its formatting changed.
   */
  parts?: DiffPart[];
};

/** The parts of a content type's schema that the comparison reads. */
export type VersionSchema = {
  fieldsets?: { fields: string[] }[];
  properties?: Record<string, Partial<FieldSchema> | undefined>;
};

export type CompareOptions = {
  schema: VersionSchema;
  blocksConfig: Partial<Record<string, BlockConfigBase>>;
  formatDate: (value: string, withTime: boolean) => string;
  t: (key: string, options?: Record<string, unknown>) => string;
};

type Data = Record<string, unknown>;

const isRecord = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// The page's title and description are fields too, so they are listed there.
const FIELD_NODES = ['title', 'description'];

// They say nothing about the content: they aren't shown as fields. The change
// note is in the list of the changes.
const SKIPPED_FIELDS = [
  'blocks',
  'blocks_layout',
  'changeNote',
  'versioning_enabled',
];

const INTERNAL_KEYS = ['@type', 'type', 'id', '@uid', 'key', 'children'];

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** The text of a rich text field's HTML, one line per block. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|tr|blockquote|pre)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, entity: string) => {
      if (entity[0] !== '#') return ENTITIES[entity.toLowerCase()] ?? match;
      const code =
        entity[1].toLowerCase() === 'x'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

const humanize = (key: string) => {
  const words = key
    .replace(/^@/, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A value in one line: a term by its title, a list by its items. */
function valueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.map(valueText).filter(Boolean).join(', ');
  }
  if (!isRecord(value)) return String(value);
  const name =
    value.title ?? value.filename ?? value.token ?? value['@id'] ?? value.url;
  if (typeof name === 'string' && name) return name;
  return Object.entries(value)
    .filter(([key]) => !INTERNAL_KEYS.includes(key))
    .map(([key, item]) => [humanize(key), valueText(item)])
    .filter(([, text]) => text)
    .map(([key, text]) => `${key}: ${text}`)
    .join(', ');
}

/** The titles of a block's settings, from the schema of its form. */
function settingTitles(
  data: Data,
  blocksConfig: CompareOptions['blocksConfig'],
): Record<string, { title?: string } | undefined> {
  const blockConfig = blocksConfig[String(data['@type'])];
  if (!blockConfig?.blockSchema) return {};
  const formData = data as unknown as BlocksFormData;
  try {
    const { blockSchema } = blockConfig;
    const schema =
      typeof blockSchema === 'function'
        ? blockSchema({
            formData,
            data: formData,
            props: { data: formData } as any,
          })
        : blockSchema;
    return applySchemaEnhancer({ schema, formData, blocksConfig })
      .properties as Record<string, { title?: string } | undefined>;
  } catch {
    // A schema that only works in the editor: the settings keep their names.
    return {};
  }
}

/** The text of a field's value, as the comparison shows it. */
export function fieldText(
  value: unknown,
  field: Partial<FieldSchema>,
  { formatDate, t }: Pick<CompareOptions, 'formatDate' | 't'>,
): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'boolean') {
    return t(value ? 'cmsui.history.yes' : 'cmsui.history.no');
  }
  if (typeof value === 'string') {
    if (field.widget === 'datetime' || field.widget === 'date') {
      return formatDate(value, field.widget === 'datetime');
    }
    const choice = (field.choices as [string, string][] | undefined)?.find(
      ([token]) => token === value,
    );
    return choice?.[1] ?? value;
  }
  if (isRecord(value)) {
    if (field.widget === 'richtext' || 'encoding' in value) {
      return htmlToText(String(value.data ?? ''));
    }
    // A file: its URL can change without a change of the file.
    if ('download' in value) {
      return [value.filename, value.size && `${value.size} B`]
        .filter(Boolean)
        .join(', ');
    }
  }
  if (Array.isArray(value)) {
    return value.map(valueText).filter(Boolean).join('\n');
  }
  return valueText(value);
}

function changeOf(
  key: string,
  label: string,
  base: string,
  compare: string,
): Change {
  return {
    key,
    label,
    kind: !base ? 'added' : !compare ? 'removed' : 'changed',
    parts: diffText(base, compare),
  };
}

/** Changes of the fields, in the order of the edit form. */
export function compareFields(
  base: Content,
  compare: Content,
  options: CompareOptions,
): Change[] {
  const names = new Set(
    (options.schema.fieldsets ?? []).flatMap((fieldset) => fieldset.fields),
  );
  return [...names].flatMap((name): Change[] => {
    if (SKIPPED_FIELDS.includes(name)) return [];
    const field = options.schema.properties?.[name] ?? {};
    const label = field.title || humanize(name);
    const [from, to] = [base, compare].map(
      (content) => (content as unknown as Data)[name],
    );
    const [fromText, toText] = [from, to].map((value) =>
      fieldText(value, field, options),
    );
    if (fromText !== toText) return [changeOf(name, label, fromText, toText)];
    // The text of a rich text field is the same, but not its markup.
    return isRecord(from) &&
      isRecord(to) &&
      typeof from.data === 'string' &&
      from.data !== to.data
      ? [{ key: name, label, kind: 'changed' }]
      : [];
  });
}

/** The Plate document of a version, without what is also a field. */
export function documentOf(content: Content): Value {
  const region = content.blocks?.[MAIN_REGION] as { value?: Value } | undefined;
  return (region?.value ?? []).filter(
    (node) => !FIELD_NODES.includes(String(node['@type'] ?? node.type)),
  );
}

// Their values are names, and not something that the user wrote.
const NAMED_VALUES = ['align', 'blockWidth', 'listStyleType', 'textAlign'];

/** Names the changes in a Plate document. */
export function describeChanges(options: CompareOptions): DescribeDiff {
  const { t, blocksConfig } = options;

  const elementName = (type: string) =>
    t(`cmsui.history.elements.${type}`, { defaultValue: humanize(type) });

  const propertyValue = (key: string, value: unknown): string => {
    if (typeof value === 'boolean') {
      return t(value ? 'cmsui.history.yes' : 'cmsui.history.no');
    }
    const text = valueText(value);
    if (!text) return t('cmsui.history.diff.noValue');
    if (key === 'type') return elementName(text);
    return NAMED_VALUES.includes(key)
      ? t(`cmsui.history.values.${text}`, { defaultValue: humanize(text) })
      : text;
  };

  return (node, operation) => {
    const data = node as Data;
    const isText = typeof data.text === 'string';
    const blockType = data['@type'];
    const { type } = operation;
    const title = t(
      `cmsui.history.diff.${
        { insert: 'added', delete: 'removed', update: 'changed' }[type]
      }`,
    );
    if (type !== 'update' && isText) return { title };
    const name =
      typeof blockType === 'string'
        ? blocksConfig[blockType]?.title || humanize(blockType)
        : isText
          ? undefined
          : elementName(String(data.type));
    if (operation.type !== 'update') return { title, name };

    const { properties, newProperties } = operation;
    const titles =
      typeof blockType === 'string' ? settingTitles(data, blocksConfig) : {};
    return {
      title,
      // Another type is one of the changes.
      name: 'type' in newProperties ? undefined : name,
      properties: [
        ...new Set([...Object.keys(properties), ...Object.keys(newProperties)]),
      ].map((key) => {
        const label = titles[key]?.title;
        // A mark that a text doesn't have is off.
        const [from, to] = [properties[key], newProperties[key]].map(
          (value, index, values) =>
            value === undefined && typeof values[1 - index] === 'boolean'
              ? false
              : value,
        );
        return {
          label:
            typeof label === 'string'
              ? label
              : t(`cmsui.history.properties.${key}`, {
                  defaultValue: humanize(key),
                }),
          from: propertyValue(key, from),
          to: propertyValue(key, to),
        };
      }),
    };
  };
}
