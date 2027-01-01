import { afterEach, describe, expect, it, vi } from 'vitest';
import { KEYS } from 'platejs';
import type { SlateEditor, Value } from 'platejs';

import {
  migrateLegacyBold,
  migrateLegacyBoldInValue,
} from './legacy-bold-plugin';
import {
  migrateLegacyItalic,
  migrateLegacyItalicInValue,
} from './legacy-italic-plugin';
import {
  migrateLegacyStrikethrough,
  migrateLegacyStrikethroughInValue,
} from './legacy-strikethrough-plugin';
import { migrateLegacyCodeInValue } from './legacy-code-plugin';
import { migrateLegacyListsInValue } from './legacy-list-plugin';
import { migrateLegacyBlockquotesInValue } from './legacy-blockquote-plugin';
import {
  migrateLegacyLink,
  migrateLegacyLinksInValue,
  migrateLegacyLinksInValueStatic,
} from './legacy-link-plugin';
import {
  migrateLegacyBlockWidthsInValue,
  normalizeLegacyValue,
} from '../../../migrations';
import config from '@plone/registry';

const registryBlocks = config.blocks as Record<string, unknown>;
const initialRegistryState = {
  widths: registryBlocks.widths,
  plateBlocksConfig: registryBlocks.plateBlocksConfig,
  blocksConfig: registryBlocks.blocksConfig,
};

afterEach(() => {
  registryBlocks.widths = initialRegistryState.widths;
  registryBlocks.plateBlocksConfig = initialRegistryState.plateBlocksConfig;
  registryBlocks.blocksConfig = initialRegistryState.blocksConfig;
});

describe('legacy bold migration helpers', () => {
  it('calls transforms to bold text and unwrap strong elements', () => {
    const setNodes = vi.fn();
    const unwrapNodes = vi.fn(
      ({ match }: { match: (node: unknown) => boolean }) => {
        expect(match({ type: 'strong', children: [] })).toBe(true);
        expect(match({ type: 'p', children: [] })).toBe(false);
      },
    );

    const editor = {
      tf: { setNodes, unwrapNodes },
    } as unknown as SlateEditor;

    migrateLegacyBold(editor, [0]);

    expect(setNodes).toHaveBeenCalledTimes(1);
    const [props, options] = setNodes.mock.calls[0]!;
    expect(props).toEqual({ bold: true });
    expect(options?.mode).toBe('all');
    expect(options?.match?.({ text: 'x' })).toBe(true);
    expect(options?.match?.({ type: 'div' })).toBe(false);

    expect(unwrapNodes).toHaveBeenCalledTimes(1);
  });

  it('normalizes inline strong wrappers into bold text, idempotently', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          { text: 'plain' },
          {
            type: 'strong',
            children: [{ text: 'bold' }],
          },
          {
            type: 'strong',
            children: [
              {
                type: 'span',
                children: [{ text: 'nested' }],
              },
            ],
          },
        ],
      } as any,
    ];

    migrateLegacyBoldInValue(value);

    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'bold', bold: true },
          {
            type: 'span',
            children: [{ text: 'nested', bold: true }],
          },
        ],
      },
    ]);

    migrateLegacyBoldInValue(value);
    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'bold', bold: true },
          {
            type: 'span',
            children: [{ text: 'nested', bold: true }],
          },
        ],
      },
    ]);
  });
});

describe('legacy italic migration helpers', () => {
  it('calls transforms to italicize text and unwrap em elements', () => {
    const setNodes = vi.fn();
    const unwrapNodes = vi.fn(
      ({ match }: { match: (node: unknown) => boolean }) => {
        expect(match({ type: 'em', children: [] })).toBe(true);
        expect(match({ type: 'p', children: [] })).toBe(false);
      },
    );

    const editor = {
      tf: { setNodes, unwrapNodes },
    } as unknown as SlateEditor;

    migrateLegacyItalic(editor, [0]);

    expect(setNodes).toHaveBeenCalledTimes(1);
    const [props, options] = setNodes.mock.calls[0]!;
    expect(props).toEqual({ italic: true });
    expect(options?.mode).toBe('all');
    expect(options?.match?.({ text: 'x' })).toBe(true);
    expect(options?.match?.({ type: 'div' })).toBe(false);

    expect(unwrapNodes).toHaveBeenCalledTimes(1);
  });

  it('normalizes inline em wrappers into italic text, idempotently', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          { text: 'plain' },
          {
            type: 'em',
            children: [{ text: 'italic' }],
          },
          {
            type: 'em',
            children: [
              {
                type: 'span',
                children: [{ text: 'nested' }],
              },
            ],
          },
        ],
      } as any,
    ];

    migrateLegacyItalicInValue(value);

    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'italic', italic: true },
          {
            type: 'span',
            children: [{ text: 'nested', italic: true }],
          },
        ],
      },
    ]);

    migrateLegacyItalicInValue(value);
    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'italic', italic: true },
          {
            type: 'span',
            children: [{ text: 'nested', italic: true }],
          },
        ],
      },
    ]);
  });
});

describe('legacy strikethrough migration helpers', () => {
  it('calls transforms to apply strikethrough and unwrap del elements', () => {
    const setNodes = vi.fn();
    const unwrapNodes = vi.fn(
      ({ match }: { match: (node: unknown) => boolean }) => {
        expect(match({ type: 'del', children: [] })).toBe(true);
        expect(match({ type: 'p', children: [] })).toBe(false);
      },
    );

    const editor = {
      tf: { setNodes, unwrapNodes },
    } as unknown as SlateEditor;

    migrateLegacyStrikethrough(editor, [0]);

    expect(setNodes).toHaveBeenCalledTimes(1);
    const [props, options] = setNodes.mock.calls[0]!;
    expect(props).toEqual({ strikethrough: true });
    expect(options?.mode).toBe('all');
    expect(options?.match?.({ text: 'x' })).toBe(true);
    expect(options?.match?.({ type: 'div' })).toBe(false);

    expect(unwrapNodes).toHaveBeenCalledTimes(1);
  });

  it('normalizes inline del wrappers into strikethrough text, idempotently', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          { text: 'plain' },
          {
            type: 'del',
            children: [{ text: 'strike' }],
          },
          {
            type: 'del',
            children: [
              {
                type: 'span',
                children: [{ text: 'nested' }],
              },
            ],
          },
        ],
      } as any,
    ];

    migrateLegacyStrikethroughInValue(value);

    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'strike', strikethrough: true },
          {
            type: 'span',
            children: [{ text: 'nested', strikethrough: true }],
          },
        ],
      },
    ]);

    migrateLegacyStrikethroughInValue(value);
    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'plain' },
          { text: 'strike', strikethrough: true },
          {
            type: 'span',
            children: [{ text: 'nested', strikethrough: true }],
          },
        ],
      },
    ]);
  });
});

describe('legacy inline element aliases', () => {
  it.each([
    ['b', migrateLegacyBoldInValue, 'bold'],
    ['i', migrateLegacyItalicInValue, 'italic'],
    ['s', migrateLegacyStrikethroughInValue, 'strikethrough'],
  ] as const)(
    'normalizes inline %s wrappers into the %s mark',
    (type, migrate, mark) => {
      const value: Value = [
        {
          type: 'p',
          children: [
            { text: 'before ' },
            { type, children: [{ text: 'marked' }] },
            { text: ' after' },
          ],
        } as any,
      ];

      migrate(value);

      expect(value).toEqual([
        {
          type: 'p',
          children: [
            { text: 'before ' },
            { text: 'marked', [mark]: true },
            { text: ' after' },
          ],
        },
      ]);
    },
  );
});

describe('legacy inline code migration helpers', () => {
  it('normalizes inline code elements into code text, idempotently', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          { text: 'Run ' },
          { type: 'code', children: [{ text: 'pnpm install' }] },
          { text: ' first, then ' },
          {
            type: 'code',
            children: [{ type: 'strong', children: [{ text: 'make' }] }],
          },
        ],
      } as any,
    ];

    const expected = [
      {
        type: 'p',
        children: [
          { text: 'Run ' },
          { text: 'pnpm install', code: true },
          { text: ' first, then ' },
          {
            type: 'strong',
            children: [{ text: 'make', code: true }],
          },
        ],
      },
    ];

    migrateLegacyCodeInValue(value);
    expect(value).toEqual(expected);

    migrateLegacyCodeInValue(value);
    expect(value).toEqual(expected);
  });

  it('leaves code text leaves and code blocks alone', () => {
    const value: Value = [
      {
        type: 'p',
        children: [{ text: 'x', code: true }],
      },
      {
        type: 'code_block',
        children: [{ type: 'code_line', children: [{ text: 'const a;' }] }],
      },
    ] as any;
    const snapshot = structuredClone(value);

    migrateLegacyCodeInValue(value);

    expect(value).toEqual(snapshot);
  });
});

describe('legacy list migration helpers', () => {
  it('flattens unordered lists into list-style paragraphs with listStart', () => {
    const value: Value = [
      {
        type: 'ul',
        children: [
          {
            type: 'li',
            children: [{ text: 'first' }],
          },
          {
            type: 'li',
            children: [{ text: 'second' }],
          },
        ],
      } as any,
    ];

    migrateLegacyListsInValue(value);

    expect(value).toEqual([
      {
        type: KEYS.p,
        children: [{ text: 'first' }],
        indent: 1,
        listStyleType: KEYS.ul,
      },
      {
        type: KEYS.p,
        children: [{ text: 'second' }],
        indent: 1,
        listStyleType: KEYS.ul,
        listStart: 2,
      },
    ]);

    migrateLegacyListsInValue(value);
    expect(value).toEqual([
      {
        type: KEYS.p,
        children: [{ text: 'first' }],
        indent: 1,
        listStyleType: KEYS.ul,
      },
      {
        type: KEYS.p,
        children: [{ text: 'second' }],
        indent: 1,
        listStyleType: KEYS.ul,
        listStart: 2,
      },
    ]);
  });

  it('gives the theme of a list to its items', () => {
    const value: Value = [
      {
        type: 'ol',
        theme: 'grey',
        children: [
          { type: 'li', children: [{ text: 'first' }] },
          { type: 'li', children: [{ text: 'second' }] },
        ],
      } as any,
    ];

    expect(migrateLegacyListsInValue(value)).toMatchObject([
      { type: KEYS.p, theme: 'grey', children: [{ text: 'first' }] },
      { type: KEYS.p, theme: 'grey', children: [{ text: 'second' }] },
    ]);
  });

  it('normalizes nested lists within other elements', () => {
    const value: Value = [
      {
        type: 'div',
        children: [
          { text: 'before' },
          {
            type: 'ol',
            children: [
              { type: 'li', children: [{ text: 'one' }] },
              { type: 'li', children: [{ text: 'two' }] },
            ],
          },
        ],
      } as any,
    ];

    migrateLegacyListsInValue(value);

    expect(value).toEqual([
      {
        type: 'div',
        children: [
          { text: 'before' },
          {
            type: KEYS.p,
            children: [{ text: 'one' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listRestartPolite: 1,
          },
          {
            type: KEYS.p,
            children: [{ text: 'two' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listStart: 2,
          },
        ],
      },
    ]);
  });

  it('normalizes ordered lists with restart and listStart markers', () => {
    const value: Value = [
      {
        type: 'ol',
        children: [
          { type: 'li', children: [{ text: 'one' }] },
          { type: 'li', children: [{ text: 'two' }] },
          { type: 'li', children: [{ text: 'three' }] },
        ],
      } as any,
    ];

    migrateLegacyListsInValue(value);

    expect(value).toEqual([
      {
        type: KEYS.p,
        children: [{ text: 'one' }],
        indent: 1,
        listStyleType: KEYS.ol,
        listRestartPolite: 1,
      },
      {
        type: KEYS.p,
        children: [{ text: 'two' }],
        indent: 1,
        listStyleType: KEYS.ol,
        listStart: 2,
      },
      {
        type: KEYS.p,
        children: [{ text: 'three' }],
        indent: 1,
        listStyleType: KEYS.ol,
        listStart: 3,
      },
    ]);
  });
});

describe('legacy link migration helpers', () => {
  it('migrates a single legacy link node using editor transforms', () => {
    const setNodes = vi.fn();
    const unsetNodes = vi.fn();
    const editor = {
      getType: () => KEYS.link,
      tf: { setNodes, unsetNodes },
    } as unknown as SlateEditor;

    const node = {
      type: 'link',
      data: { url: 'https://example.com', target: '_blank' },
    } as any;

    migrateLegacyLink(editor, [0], node);

    expect(setNodes).toHaveBeenCalledWith(
      { type: KEYS.link, url: 'https://example.com', target: '_blank' },
      { at: [0] },
    );
    expect(unsetNodes).toHaveBeenCalledWith('data', { at: [0] });
  });

  it('normalizes legacy link shapes in static values', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          {
            type: 'link',
            data: { url: 'https://a.com', target: '_blank' },
            children: [{ text: 'a' }],
          },
          {
            type: KEYS.link,
            data: { url: 'https://b.com' },
            children: [{ text: 'b' }],
          },
          {
            type: 'link',
            children: [{ text: 'c' }],
          },
        ],
      } as any,
    ];

    migrateLegacyLinksInValueStatic(value);

    expect(value[0]?.children).toEqual([
      {
        type: KEYS.link,
        url: 'https://a.com',
        target: '_blank',
        children: [{ text: 'a' }],
      },
      {
        type: KEYS.link,
        url: 'https://b.com',
        children: [{ text: 'b' }],
      },
      {
        type: KEYS.link,
        children: [{ text: 'c' }],
      },
    ]);
  });

  it('normalizes legacy link shapes using editor-aware migration', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          {
            type: 'link',
            data: { url: 'https://a.com' },
            children: [{ text: 'link' }],
          },
        ],
      } as any,
    ];

    const editor = {
      getType: () => KEYS.link,
    } as unknown as SlateEditor;

    migrateLegacyLinksInValue(editor, value);

    expect(value[0]?.children?.[0]).toEqual({
      type: KEYS.link,
      url: 'https://a.com',
      children: [{ text: 'link' }],
    });
  });
});

describe('legacy blockquote migration helpers', () => {
  it('wraps flat blockquote text in a paragraph', () => {
    const value: Value = [
      {
        type: KEYS.blockquote,
        id: 'quote',
        blockWidth: 'default',
        children: [{ text: 'Quote' }],
      },
    ];

    migrateLegacyBlockquotesInValue(value);

    expect(value).toEqual([
      {
        type: KEYS.blockquote,
        id: 'quote',
        blockWidth: 'default',
        children: [{ type: KEYS.p, children: [{ text: 'Quote' }] }],
      },
    ]);
  });

  it('keeps inline links in the wrapped paragraph', () => {
    const value: Value = [
      {
        type: KEYS.blockquote,
        children: [
          { text: 'See ' },
          {
            type: KEYS.link,
            url: 'https://plone.org',
            children: [{ text: 'Plone' }],
          },
          { text: ' now', bold: true },
        ],
      },
    ];

    migrateLegacyBlockquotesInValue(value);

    expect(value).toEqual([
      {
        type: KEYS.blockquote,
        children: [
          {
            type: KEYS.p,
            children: [
              { text: 'See ' },
              {
                type: KEYS.link,
                url: 'https://plone.org',
                children: [{ text: 'Plone' }],
              },
              { text: ' now', bold: true },
            ],
          },
        ],
      },
    ]);
  });

  it('wraps inline runs while keeping existing block children', () => {
    const value: Value = [
      {
        type: KEYS.blockquote,
        children: [
          { text: 'before' },
          { type: KEYS.p, children: [{ text: 'block' }] },
          { text: 'after' },
        ],
      },
    ];

    migrateLegacyBlockquotesInValue(value);

    expect(value).toEqual([
      {
        type: KEYS.blockquote,
        children: [
          { type: KEYS.p, children: [{ text: 'before' }] },
          { type: KEYS.p, children: [{ text: 'block' }] },
          { type: KEYS.p, children: [{ text: 'after' }] },
        ],
      },
    ]);
  });

  it('migrates blockquotes nested in other elements', () => {
    const value: Value = [
      {
        type: 'column_group',
        children: [
          {
            type: 'column',
            children: [
              { type: KEYS.blockquote, children: [{ text: 'nested' }] },
            ],
          },
        ],
      },
    ];

    migrateLegacyBlockquotesInValue(value);

    expect(value).toEqual([
      {
        type: 'column_group',
        children: [
          {
            type: 'column',
            children: [
              {
                type: KEYS.blockquote,
                children: [{ type: KEYS.p, children: [{ text: 'nested' }] }],
              },
            ],
          },
        ],
      },
    ]);
  });

  it('leaves container blockquotes and other blocks unchanged', () => {
    const containerValue: Value = [
      {
        type: KEYS.blockquote,
        children: [
          { type: KEYS.p, children: [{ text: 'one' }] },
          { type: KEYS.p, children: [{ text: 'two' }] },
        ],
      },
      { type: KEYS.p, children: [{ text: 'plain' }] },
    ];
    const expected = structuredClone(containerValue);

    migrateLegacyBlockquotesInValue(containerValue);
    expect(containerValue).toEqual(expected);

    // Running it again on migrated output is a no-op.
    migrateLegacyBlockquotesInValue(containerValue);
    expect(containerValue).toEqual(expected);
  });
});

describe('normalizeLegacyValue', () => {
  it('converts legacy flat blockquotes after migrating their legacy links', () => {
    const value: Value = [
      {
        type: KEYS.blockquote,
        children: [
          { text: 'Read ' },
          {
            type: 'link',
            data: { url: 'https://plone.org' },
            children: [{ text: 'this' }],
          },
        ],
      },
    ];

    const normalized = normalizeLegacyValue(value)!;
    const blockquote = normalized[0] as any;

    expect(blockquote.type).toBe(KEYS.blockquote);
    expect(blockquote.children).toHaveLength(1);
    expect(blockquote.children[0].type).toBe(KEYS.p);
    expect(blockquote.children[0].children[1]).toMatchObject({
      type: KEYS.link,
      url: 'https://plone.org',
      children: [{ text: 'this' }],
    });
  });

  it('applies bold, italic, strikethrough, list, and link migrations in one pass', () => {
    const value: Value = [
      {
        type: 'p',
        children: [
          {
            type: 'strong',
            children: [{ text: 'bold' }],
          },
          {
            type: 'em',
            children: [{ text: 'italic' }],
          },
          {
            type: 'del',
            children: [{ text: 'strike' }],
          },
          {
            type: 'link',
            data: { url: 'https://example.com' },
            children: [{ text: 'link' }],
          },
          {
            type: 'ol',
            children: [
              { type: 'li', children: [{ text: 'first' }] },
              { type: 'li', children: [{ text: 'second' }] },
            ],
          },
        ],
      } as any,
    ];

    normalizeLegacyValue(value);

    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'bold', bold: true },
          { text: 'italic', italic: true },
          { text: 'strike', strikethrough: true },
          {
            type: KEYS.link,
            url: 'https://example.com',
            children: [{ text: 'link' }],
          },
          {
            type: KEYS.p,
            children: [{ text: 'first' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listRestartPolite: 1,
          },
          {
            type: KEYS.p,
            children: [{ text: 'second' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listStart: 2,
          },
        ],
      },
    ]);

    normalizeLegacyValue(value);
    expect(value).toEqual([
      {
        type: 'p',
        children: [
          { text: 'bold', bold: true },
          { text: 'italic', italic: true },
          { text: 'strike', strikethrough: true },
          {
            type: KEYS.link,
            url: 'https://example.com',
            children: [{ text: 'link' }],
          },
          {
            type: KEYS.p,
            children: [{ text: 'first' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listRestartPolite: 1,
          },
          {
            type: KEYS.p,
            children: [{ text: 'second' }],
            indent: 1,
            listStyleType: KEYS.ol,
            listStart: 2,
          },
        ],
      },
    ]);
  });
});

describe('legacy block width migration helpers', () => {
  it('injects configured default widths for block elements without blockWidth', () => {
    registryBlocks.widths = [
      {
        name: 'narrow',
        label: 'Narrow',
        style: { '--block-width': 'var(--narrow-container-width)' },
      },
      {
        name: 'default',
        label: 'Default',
        style: { '--block-width': 'var(--default-container-width)' },
      },
    ];
    registryBlocks.plateBlocksConfig = {
      p: {
        blockWidth: {
          defaultWidth: 'narrow',
          widths: ['narrow'],
        },
      },
    };

    const value: Value = [
      {
        type: 'p',
        children: [{ text: 'Paragraph without width' }],
      } as any,
    ];

    migrateLegacyBlockWidthsInValue(value);

    expect(value).toEqual([
      {
        type: 'p',
        blockWidth: 'narrow',
        children: [{ text: 'Paragraph without width' }],
      },
    ]);
  });
});
