import { diffArrays, diffWordsWithSpace } from 'diff';
import { applySchemaEnhancer, PLONE_BLOCK_TYPE } from '@plone/helpers';
import { PLATE_TYPE, SOMERSAULT_KEY } from '@plone/plate/constants';
import type {
  BlockConfigBase,
  BlocksFormData,
  Content,
  FieldSchema,
} from '@plone/types';

/** A piece of text that both versions have, or only one of them. */
export type DiffPart = { value: string; added?: boolean; removed?: boolean };

/** A field, or a piece of the page, that isn't the same in both versions. */
export type Change = {
  key: string;
  label: string;
  kind: 'added' | 'removed' | 'changed';
  /**
   * The text of both versions, empty for a piece without any. Not set when
   * the text is the same, and the formatting or the settings changed.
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

/** A block or an element of the page, as the comparison sees it. */
type Piece = {
  id?: string;
  type: string;
  label: string;
  text: string;
  /** Everything it has, to find the changes that don't show in the text. */
  raw: string;
};

const isRecord = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** JSON with sorted keys, so that the order of the keys doesn't matter. */
function stableJSON(value: unknown): string {
  return (
    JSON.stringify(value, (_key, item) =>
      isRecord(item)
        ? Object.fromEntries(
            Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)),
          )
        : item,
    ) ?? ''
  );
}

// The page's title and description are fields too, so they are listed there.
const FIELD_PIECES = ['title', 'description'];

// They say nothing about the content: they aren't shown as fields. The change
// note is in the list of the changes.
const SKIPPED_FIELDS = [
  'blocks',
  'blocks_layout',
  'changeNote',
  'versioning_enabled',
];

const INTERNAL_KEYS = ['@type', 'type', 'id', '@uid', 'key', 'children'];

const INLINE_TYPES = ['a', 'link', 'mention', 'inline_equation', 'date'];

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

function linkTarget(node: Data): string {
  const url = node.url ?? (isRecord(node.data) ? node.data.url : undefined);
  return typeof url === 'string' ? url : '';
}

/** The text of a Plate or Slate node, with the targets of its links. */
function nodeText(node: unknown): string {
  if (!isRecord(node)) return '';
  if (typeof node.text === 'string') return node.text;
  const children = Array.isArray(node.children) ? node.children : [];
  let text = '';
  let previousIsBlock = false;
  for (const child of children) {
    const isBlock =
      isRecord(child) &&
      typeof child.text !== 'string' &&
      !INLINE_TYPES.includes(String(child.type));
    if (text && (isBlock || previousIsBlock)) text += '\n';
    text += nodeText(child);
    previousIsBlock = isBlock;
  }
  if (!text && typeof node.value === 'string') return node.value;
  const target = linkTarget(node);
  return target && INLINE_TYPES.includes(String(node.type))
    ? `${text} (${target})`
    : text;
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

/** The settings of a block, one per line. */
function settingsText(data: Data, options: CompareOptions): string {
  const titles = settingTitles(data, options.blocksConfig);
  return Object.entries(data)
    .filter(([key]) => !INTERNAL_KEYS.includes(key))
    .map(([key, value]) => {
      const text =
        typeof value === 'boolean'
          ? options.t(value ? 'cmsui.history.yes' : 'cmsui.history.no')
          : valueText(value);
      const title = titles[key]?.title;
      return text
        ? `${typeof title === 'string' ? title : humanize(key)}: ${text}`
        : '';
    })
    .filter(Boolean)
    .join('\n');
}

function blockPiece(
  data: Data,
  options: CompareOptions,
  id = typeof data.id === 'string' ? data.id : undefined,
): Piece {
  const type = String(data['@type'] ?? '');
  const isText = type === 'slate' || type === 'text';
  const title = options.blocksConfig[type]?.title;
  return {
    id,
    type,
    label: isText
      ? options.t('cmsui.history.elements.p')
      : title || humanize(type),
    text:
      isText && Array.isArray(data.value)
        ? nodeText({ children: data.value })
        : settingsText(data, options),
    raw: stableJSON({ ...data, id: undefined }),
  };
}

function nodePieces(value: unknown[], options: CompareOptions): Piece[] {
  return value.filter(isRecord).flatMap((node): Piece[] => {
    const type = String(node.type ?? 'p');
    if (FIELD_PIECES.includes(type)) return [];
    if (type === PLONE_BLOCK_TYPE) {
      return FIELD_PIECES.includes(String(node['@type']))
        ? []
        : [blockPiece(node, options)];
    }
    const text = nodeText(node);
    return [
      {
        id: typeof node.id === 'string' ? node.id : undefined,
        type,
        label: options.t(`cmsui.history.elements.${type}`, {
          defaultValue: humanize(type),
        }),
        text: text || settingsText(node, options),
        raw: stableJSON({ ...node, id: undefined }),
      },
    ];
  });
}

/** The blocks and elements of a version's page, in their order. */
function contentPieces(content: Content, options: CompareOptions): Piece[] {
  const blocks = (content.blocks ?? {}) as Record<string, unknown>;
  const items = content.blocks_layout?.items;
  const ids = Array.isArray(items) ? items.map(String) : [];
  // The region with the document may not be in the layout.
  const documents = Object.keys(blocks).filter((id) => {
    const block = blocks[id];
    return (
      isRecord(block) &&
      [PLATE_TYPE, SOMERSAULT_KEY].includes(String(block['@type'])) &&
      Array.isArray(block.value)
    );
  });
  // A page with a document only shows the document.
  return (documents.length > 0 ? documents : ids).flatMap((id) => {
    const block = blocks[id];
    if (!isRecord(block)) return [];
    if (documents.length > 0) {
      return nodePieces(block.value as unknown[], options);
    }
    return FIELD_PIECES.includes(String(block['@type']))
      ? []
      : [blockPiece(block, options, id)];
  });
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
    parts: diffWordsWithSpace(base, compare).map(
      ({ value, added, removed }) => ({
        value,
        ...(added && { added }),
        ...(removed && { removed }),
      }),
    ),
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

/**
 * Changes of the page, in its order. A piece that moved shows as removed
 * from its old position and added in its new one.
 */
export function compareContent(
  base: Content,
  compare: Content,
  options: CompareOptions,
): Change[] {
  const same = (a: Piece, b: Piece) =>
    a.raw === b.raw ||
    (a.id !== undefined && a.id === b.id) ||
    (a.text !== '' && a.text === b.text);
  const from = contentPieces(base, options);
  const to = contentPieces(compare, options);
  const changes: Change[] = [];
  let fromIndex = 0;
  let toIndex = 0;

  const parts = diffArrays(from, to, { comparator: same });
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    if (!part.added && !part.removed) {
      for (let i = 0; i < part.count; i++) {
        const [a, b] = [from[fromIndex++], to[toIndex++]];
        const key = `content-${fromIndex}-${toIndex}`;
        if (a.text !== b.text) {
          changes.push(changeOf(key, b.label, a.text, b.text));
        } else if (a.raw !== b.raw && a.type === b.type) {
          changes.push({ key, label: b.label, kind: 'changed' });
        } else if (a.label !== b.label && a.id !== undefined && a.id === b.id) {
          // For example, a paragraph that became a heading.
          changes.push({
            key,
            label: `${a.label} → ${b.label}`,
            kind: 'changed',
          });
        }
      }
      continue;
    }
    // The pieces replaced at a position: those of the same type are compared
    // in pairs, the rest were removed or added.
    const next = parts[index + 1];
    const isReplaced = next && Boolean(next.added) !== Boolean(part.added);
    const pair = isReplaced && (next.added || next.removed);
    const removedCount = part.removed ? part.count : pair ? next.count : 0;
    const addedCount = part.added ? part.count : pair ? next.count : 0;
    if (pair) index++;
    const removed = from.slice(fromIndex, fromIndex + removedCount);
    const added = to.slice(toIndex, toIndex + addedCount);
    const length = Math.max(removed.length, added.length);
    for (let i = 0; i < length; i++) {
      const [a, b] = [removed[i], added[i]];
      const key = `content-${fromIndex + i}-${toIndex + i}-replaced`;
      if (a && b && a.type === b.type) {
        changes.push(changeOf(key, b.label, a.text, b.text));
        continue;
      }
      // An empty paragraph is only space between the others.
      if (a && !isEmptyParagraph(a)) {
        changes.push(pieceChange(`${key}-removed`, a, 'removed'));
      }
      if (b && !isEmptyParagraph(b)) {
        changes.push(pieceChange(`${key}-added`, b, 'added'));
      }
    }
    fromIndex += removedCount;
    toIndex += addedCount;
  }
  return changes;
}

const isEmptyParagraph = ({ type, text }: Piece) =>
  ['p', 'slate', 'text'].includes(type) && !text.trim();

const pieceChange = (
  key: string,
  piece: Piece,
  kind: 'added' | 'removed',
): Change => ({
  key,
  label: piece.label,
  kind,
  parts: piece.text ? [{ value: piece.text, [kind]: true }] : [],
});
