import type { Descendant, TElement, TText, Value } from 'platejs';

/**
 * Converts the HTML of a Plone rich text field to a Plate value and back,
 * for the rich text editor (`config/presets/richtext-editor`).
 *
 * The converters cover what the text editor edits, and nothing else:
 *
 * - paragraphs, and headings from level 2 to level 4
 * - bulleted and numbered lists, nested
 * - links, and bold and italic text
 * - line breaks
 *
 * Both run synchronously, so a form field that holds the HTML is current
 * after every change in the editor. Plate's own `serializeHtml` is
 * asynchronous, wraps the HTML in its editor markup, and renders every list
 * item as a list of its own; Plate's HTML deserializer drops the list
 * structure. See the "Rich text fields" section of the form fields guide.
 */

/** The result of `htmlToValue`. */
export type HtmlToValueResult = {
  /** The Plate value, with at least one block. */
  value: Value;
  /**
   * The elements of the HTML that the editor cannot represent, by tag name,
   * sorted. Their text is kept, but their markup is lost when the value is
   * converted back to HTML. Empty when the conversion loses nothing.
   */
  unsupported: string[];
};

type Marks = { bold?: true; italic?: true };

type ListContext = {
  listStyleType: 'disc' | 'decimal';
  indent: number;
  /** The number of the first item of a numbered list, when it is not 1. */
  restart?: number;
};

type Block = TElement & {
  listStyleType?: string;
  indent?: number;
  listRestartPolite?: number;
};

const HEADINGS = new Set(['h2', 'h3', 'h4']);

/** Headings outside the editor's levels, and the level they become. */
const HEADING_FALLBACK: Record<string, string> = {
  h1: 'h2',
  h5: 'h4',
  h6: 'h4',
};

/** Inline elements whose text is kept, without their formatting. */
const UNSUPPORTED_INLINE = new Set([
  'abbr',
  'cite',
  'code',
  'del',
  'dfn',
  'font',
  'ins',
  'kbd',
  'mark',
  'q',
  's',
  'samp',
  'small',
  'strike',
  'sub',
  'sup',
  'time',
  'u',
  'var',
]);

/** Elements dropped with their content: their text is not part of the text. */
const DROPPED = new Set([
  'audio',
  'canvas',
  'embed',
  'hr',
  'iframe',
  'img',
  'noscript',
  'object',
  'picture',
  'script',
  'style',
  'svg',
  'template',
  'video',
]);

/** Collects blocks and their inline content while walking the HTML. */
class ValueBuilder {
  readonly blocks: Block[] = [];
  readonly unsupported = new Set<string>();
  private block: Block | null = null;
  /** Where inline content goes: the block, or the link being built. */
  private inlineTargets: Descendant[][] = [];

  startBlock(type: string, list?: ListContext) {
    this.endBlock();
    this.block = { type, children: [] };
    if (list) {
      this.block.listStyleType = list.listStyleType;
      this.block.indent = list.indent;
      if (list.restart !== undefined) {
        this.block.listRestartPolite = list.restart;
      }
    }
    this.inlineTargets = [this.block.children];
  }

  endBlock() {
    if (!this.block) return;
    trimBlock(this.block.children);
    if (this.block.children.length === 0) {
      this.block.children.push({ text: '' });
    }
    this.blocks.push(this.block);
    this.block = null;
    this.inlineTargets = [];
  }

  get hasBlock() {
    return this.block !== null;
  }

  pushText(text: string, marks: Marks, list?: ListContext) {
    if (!this.block) {
      // Text outside of a block, such as plain text or the text of a <div>,
      // makes a paragraph. Whitespace between blocks does not.
      if (text.trim() === '') return;
      this.startBlock('p', list);
    }
    const target = this.inlineTargets[this.inlineTargets.length - 1];
    const last = target[target.length - 1] as TText | undefined;
    if (last && 'text' in last && sameMarks(last, marks)) {
      last.text += text;
    } else {
      target.push({ text, ...marks });
    }
  }

  startLink(url: string, target: string | null, list?: ListContext) {
    if (!this.block) this.startBlock('p', list);
    const link: TElement = { type: 'a', url, children: [] };
    if (target) link.target = target;
    this.inlineTargets[this.inlineTargets.length - 1].push(link);
    this.inlineTargets.push(link.children);
  }

  endLink() {
    const children = this.inlineTargets.pop();
    if (children && children.length === 0) children.push({ text: '' });
  }
}

const sameMarks = (text: TText, marks: Marks) =>
  !!text.bold === !!marks.bold && !!text.italic === !!marks.italic;

/** Removes the whitespace at the start and the end of a block. */
const trimBlock = (children: Descendant[]) => {
  const first = children[0];
  if (first && 'text' in first) {
    first.text = (first.text as string).replace(/^[ \t\r\n]+/, '');
  }
  const last = children[children.length - 1];
  if (last && 'text' in last) {
    last.text = (last.text as string).replace(/[ \t\r\n]+$/, '');
  }
  if (
    children.length === 1 &&
    'text' in children[0] &&
    children[0].text === ''
  ) {
    children.splice(0, 1);
  }
};

const walkChildren = (
  builder: ValueBuilder,
  node: Node,
  marks: Marks,
  list?: ListContext,
) => {
  node.childNodes.forEach((child) => walk(builder, child, marks, list));
};

const walkList = (
  builder: ValueBuilder,
  element: Element,
  marks: Marks,
  list?: ListContext,
) => {
  const ordered = element.tagName.toLowerCase() === 'ol';
  const start = Number.parseInt(element.getAttribute('start') ?? '', 10);
  let first = true;
  builder.endBlock();
  element.childNodes.forEach((child) => {
    const item: ListContext = {
      listStyleType: ordered ? 'decimal' : 'disc',
      indent: (list?.indent ?? 0) + 1,
    };
    if (ordered && first && Number.isFinite(start) && start !== 1) {
      item.restart = start;
    }
    if (child.nodeName.toLowerCase() === 'li') {
      first = false;
      builder.startBlock('p', item);
      walkChildren(builder, child, marks, item);
      builder.endBlock();
    } else {
      walk(builder, child, marks, list);
    }
  });
};

const walk = (
  builder: ValueBuilder,
  node: Node,
  marks: Marks,
  list?: ListContext,
) => {
  if (node.nodeType === 3 /* TEXT_NODE */) {
    // HTML collapses whitespace; the editor keeps it, so collapse it here.
    builder.pushText(
      (node.textContent ?? '').replace(/[ \t\r\n]+/g, ' '),
      marks,
      list,
    );
    return;
  }
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return;

  const element = node as Element;
  const tag = element.tagName.toLowerCase();

  switch (tag) {
    case 'br':
      builder.pushText('\n', marks, list);
      return;
    case 'strong':
    case 'b':
      walkChildren(builder, element, { ...marks, bold: true }, list);
      return;
    case 'em':
    case 'i':
      walkChildren(builder, element, { ...marks, italic: true }, list);
      return;
    case 'span':
      // Plone's editors wrap text in spans for styles the editor does not
      // have; the text is what matters.
      walkChildren(builder, element, marks, list);
      return;
    case 'a': {
      const href = element.getAttribute('href');
      if (!href) {
        walkChildren(builder, element, marks, list);
        return;
      }
      builder.startLink(href, element.getAttribute('target'), list);
      walkChildren(builder, element, marks, list);
      builder.endLink();
      return;
    }
    case 'p':
      if (list && builder.hasBlock) {
        // Paragraphs inside a list item: one item, separated by a line break.
        builder.pushText('\n', marks, list);
        walkChildren(builder, element, marks, list);
        return;
      }
      builder.startBlock('p', list);
      walkChildren(builder, element, marks, list);
      builder.endBlock();
      return;
    case 'ul':
    case 'ol':
      walkList(builder, element, marks, list);
      return;
    case 'li':
      // An item outside of a list.
      builder.unsupported.add(tag);
      builder.startBlock('p', list);
      walkChildren(builder, element, marks, list);
      builder.endBlock();
      return;
  }

  if (HEADINGS.has(tag) || HEADING_FALLBACK[tag]) {
    if (!HEADINGS.has(tag)) builder.unsupported.add(tag);
    builder.startBlock(HEADING_FALLBACK[tag] ?? tag, list);
    walkChildren(builder, element, marks, list);
    builder.endBlock();
    return;
  }

  builder.unsupported.add(tag);
  if (DROPPED.has(tag)) return;
  if (UNSUPPORTED_INLINE.has(tag)) {
    walkChildren(builder, element, marks, list);
    return;
  }
  // Other blocks, such as tables, block quotes and divs: their text becomes
  // paragraphs.
  builder.endBlock();
  walkChildren(builder, element, marks, list);
  builder.endBlock();
};

/**
 * Converts the HTML of a rich text field to a Plate value for the text
 * editor.
 *
 * It needs the DOM (`DOMParser`), so it runs in the browser only.
 *
 * @param html The HTML, such as the `data` of a rich text field value.
 * @returns The value, and the elements the editor cannot represent.
 */
export function htmlToValue(
  html: string | null | undefined,
): HtmlToValueResult {
  const builder = new ValueBuilder();
  if (html) {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    walkChildren(builder, body, {});
    builder.endBlock();
  }
  const value: Value =
    builder.blocks.length > 0
      ? builder.blocks
      : [{ type: 'p', children: [{ text: '' }] }];
  return { value, unsupported: [...builder.unsupported].sort() };
}

const escapeText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeAttribute = (text: string) =>
  escapeText(text).replace(/"/g, '&quot;');

const serializeText = (node: TText) => {
  let html = escapeText(node.text).replace(/\n/g, '<br>');
  if (html === '') return '';
  if (node.italic) html = `<em>${html}</em>`;
  if (node.bold) html = `<strong>${html}</strong>`;
  return html;
};

const serializeInline = (nodes: Descendant[]): string =>
  nodes
    .map((node) => {
      if ('text' in node) return serializeText(node as TText);
      const element = node as TElement;
      const children = serializeInline(element.children);
      if (element.type === 'a' && typeof element.url === 'string') {
        const target =
          typeof element.target === 'string'
            ? ` target="${escapeAttribute(element.target)}"`
            : '';
        return `<a href="${escapeAttribute(element.url)}"${target}>${children}</a>`;
      }
      return children;
    })
    .join('');

const blockTag = (type: string) => (HEADINGS.has(type) ? type : 'p');

const nodeText = (node: Descendant): string =>
  'text' in node
    ? (node.text as string)
    : (node as TElement).children.map(nodeText).join('');

type OpenList = { tag: 'ul' | 'ol'; indent: number };

/**
 * Converts a value of the text editor to HTML, for a rich text field.
 *
 * Consecutive list items become one list, and deeper items a list nested in
 * the item before them. A value without text becomes an empty string.
 *
 * @param value The editor's value.
 * @returns The HTML.
 */
export function valueToHtml(value: Value): string {
  if (value.every((node) => nodeText(node).trim() === '')) return '';

  let html = '';
  const open: OpenList[] = [];

  const closeDeeperThan = (indent: number) => {
    while (open.length > 0 && open[open.length - 1].indent > indent) {
      html += `</li></${open.pop()!.tag}>`;
    }
  };

  for (const node of value as Block[]) {
    const inline = serializeInline(node.children);
    const tag = blockTag(node.type);
    const content = tag === 'p' ? inline : `<${tag}>${inline}</${tag}>`;

    if (!node.listStyleType || !node.indent) {
      closeDeeperThan(0);
      html += `<${tag}>${inline}</${tag}>`;
      continue;
    }

    const listTag = node.listStyleType === 'decimal' ? 'ol' : 'ul';
    const restart =
      (node.listRestart as number | undefined) ?? node.listRestartPolite;
    closeDeeperThan(node.indent);
    const top = open[open.length - 1];
    if (top?.indent === node.indent) {
      if (top.tag === listTag && restart === undefined) {
        html += `</li><li>${content}`;
        continue;
      }
      html += `</li></${open.pop()!.tag}>`;
    }
    const start =
      listTag === 'ol'
        ? (restart ?? (node.listStart as number | undefined) ?? 1)
        : 1;
    const startAttribute = start !== 1 ? ` start="${start}"` : '';
    html += `<${listTag}${startAttribute}><li>${content}`;
    open.push({ tag: listTag, indent: node.indent });
  }
  closeDeeperThan(0);
  return html;
}
