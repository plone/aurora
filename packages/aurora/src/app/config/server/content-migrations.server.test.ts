import { afterEach, describe, expect, it } from 'vitest';
import { PLONE_BLOCK_TYPE } from '@plone/helpers';
import config from '@plone/registry';
import {
  MAIN_REGION,
  PLATE_TYPE,
  SOMERSAULT_KEY,
} from '@plone/plate/constants';
import type { Content, ContentBase } from '@plone/types';
import installMigrations from './migrations.server';
import { migrateContent } from './content-migrations.server';

type TestContent = Partial<ContentBase> & {
  '@id': string;
  title: string;
  blocks: Record<string, unknown>;
  blocks_layout: {
    items: string[];
  };
};

describe('content migrations', () => {
  afterEach(() => {
    config.settings = {};
    config.blocks = {} as typeof config.blocks;
    const utilities = config.utilities as Partial<Record<string, unknown>>;
    delete utilities.somersaultBlockMigration;
    delete utilities.somersaultMigration;
    delete utilities.contentMigration;
    delete utilities.migrateContent;
  });

  it('registers itself, for content that a route loads', () => {
    config.blocks = { blocksConfig: {} } as typeof config.blocks;
    installMigrations();
    const content = {
      '@id': 'http://example.com/',
      title: 'Old page',
      blocks: {
        text: {
          '@type': 'slate',
          value: [{ type: 'p', children: [{ text: 'Old text' }] }],
        },
      },
      blocks_layout: { items: ['text'] },
    } as unknown as Content;

    const migrated = config
      .getUtility({ name: 'default', type: 'migrateContent' })
      .method(content);

    expect(migrated).toBe(content);
    expect(migrated.blocks?.[MAIN_REGION]).toMatchObject({
      '@type': PLATE_TYPE,
      value: [{ type: 'p', children: [{ text: 'Old text' }] }],
    });
  });

  describe('the style fields of volto-light-theme', () => {
    const styleDefinition = (name: string, names: string[]) =>
      config.registerUtility({
        type: 'styleFieldDefinition',
        name,
        method: () =>
          names.map((value) => ({
            name: value,
            label: value,
            style: (value === 'half'
              ? { '--block-width': '50%' }
              : {}) as Record<`--${string}`, string>,
          })),
      });

    const migrateImage = (
      data: Record<string, unknown>,
      toBlock = (image: Record<string, unknown>) => image,
    ) => {
      config.blocks = {
        blocksConfig: {
          image: {
            id: 'image',
            blockSchema: {
              title: 'Image',
              fieldsets: [],
              required: [],
              properties: {
                blockWidth: { default: 'default', styleField: true },
                align: {
                  default: 'center',
                  actions: ['left', 'right', 'center'],
                  styleField: true,
                },
                size: { default: 'l', styleField: true },
              },
            },
          },
          video: { id: 'video', defaultBlockWidth: 'default' },
        },
      } as unknown as typeof config.blocks;
      installMigrations();
      styleDefinition('blockWidth', [
        'narrow',
        'default',
        'layout',
        'full',
        'half',
      ]);
      styleDefinition('align', ['left', 'center', 'right']);
      styleDefinition('size', ['s', 'm', 'l']);

      const content = {
        '@id': '/page',
        title: 'Page',
        blocks: { one: toBlock({ '@type': 'image', ...data }) },
        blocks_layout: { items: ['one'] },
      } as unknown as Content;
      const main = migrateContent(content).blocks?.[MAIN_REGION] as unknown as {
        value: any[];
      };
      return main.value[0];
    };

    afterEach(() => {
      delete (config.utilities as Partial<Record<string, unknown>>)
        .styleFieldDefinition;
    });

    const styles = {
      'blockWidth:noprefix': 'narrow',
      'align:noprefix': 'left',
      'size:noprefix': 'm',
    };
    const converted = { blockWidth: 'narrow', align: 'left', size: 'm' };

    it('keeps the width, alignment and size, and the other styles', () => {
      const node = migrateImage({ styles: { ...styles, custom: 'x' } });
      expect(node).toMatchObject(converted);
      expect(node.styles).toEqual({ custom: 'x' });
    });

    it('keeps them on a block inside a grid', () => {
      const grid = migrateImage({ styles }, (image) => ({
        '@type': 'gridBlock',
        blocks: { image },
        blocks_layout: { items: ['image'] },
      }));
      expect(grid.children[0].children[0]).toMatchObject(converted);
    });

    it('prefers a valid value that the block already has', () => {
      expect(
        migrateImage({
          blockWidth: 'layout',
          align: 'right',
          size: 'small',
          styles,
        }),
      ).toMatchObject({ blockWidth: 'layout', align: 'right', size: 'm' });
    });

    it('converts the CSS that versions 6 and 7 stored to its name', () => {
      const node = migrateImage({
        styles: {
          'blockWidth:noprefix': {
            '--block-width': 'var(--layout-container-width)',
          },
          'align:noprefix': { '--block-alignment': 'var(--align-right)' },
          'size:noprefix': 'var(--size-medium)',
        },
      });
      expect(node).toMatchObject({
        blockWidth: 'layout',
        align: 'right',
        size: 'm',
        styles: {},
      });
    });

    it('converts the CSS of a width that the site adds', () => {
      const node = migrateImage({
        styles: { 'blockWidth:noprefix': { '--block-width': '50%' } },
      });
      expect(node.blockWidth).toBe('half');
    });

    it.each([
      ['full', 'full'],
      ['wide', 'default'],
    ])('makes a width of an image aligned %s', (align, blockWidth) => {
      expect(migrateImage({ align })).toMatchObject({ blockWidth });
      expect(
        migrateImage({ align, styles: { 'blockWidth:noprefix': 'narrow' } }),
      ).toMatchObject({ blockWidth: 'narrow' });
    });

    it.each([
      ['left', 'm', 'narrow'],
      ['right', undefined, 'narrow'],
      ['left', 'l', 'default'],
      ['center', 'l', 'default'],
    ])(
      'gives an image aligned %s with the size %s the width %s',
      (align, size, blockWidth) => {
        expect(migrateImage({ align, size }).blockWidth).toBe(blockWidth);
      },
    );

    it('gives an image with the older alignment its width, whatever it stores', () => {
      const stored = { 'blockWidth:noprefix': 'layout' };
      const getWidth = (data: Record<string, unknown>) =>
        migrateImage({ size: 'm', ...data }).blockWidth;

      expect(getWidth({ align: 'left', styles: stored })).toBe('narrow');
      // The newer alignment comes with its own width, if it stores one.
      const aligned = { 'align:noprefix': 'left' };
      expect(getWidth({ styles: { ...aligned, ...stored } })).toBe('layout');
      expect(getWidth({ styles: aligned })).toBe('narrow');
      // As does a width where Aurora reads it.
      expect(getWidth({ align: 'left', blockWidth: 'full' })).toBe('full');
    });

    it('leaves alone what the block does not offer', () => {
      const unknown = {
        'blockWidth:noprefix': { '--block-width': '45%' },
        'align:noprefix': 'wide',
        'size:noprefix': 'small',
      };
      const node = migrateImage({ styles: unknown });
      expect(node).toMatchObject({ blockWidth: 'default', styles: unknown });
      expect(node).not.toHaveProperty('align');
      expect(node).not.toHaveProperty('size');
    });

    it('keeps only the width of a block without style fields', () => {
      const node = migrateImage({ '@type': 'video', styles });
      expect(node.blockWidth).toBe('narrow');
      expect(node).not.toHaveProperty('align');
      expect(node.styles).toEqual({
        'align:noprefix': 'left',
        'size:noprefix': 'm',
      });
    });
  });

  it('keeps the theme of the text blocks, lists included', () => {
    config.blocks = { blocksConfig: {} } as typeof config.blocks;
    installMigrations();
    const p = (text: string) => ({ type: 'p', children: [{ text }] });
    const li = (text: string) => ({ type: 'li', children: [{ text }] });
    const content = {
      '@id': 'http://example.com/',
      title: 'Themed page',
      blocks: {
        text: { '@type': 'slate', theme: 'grey', value: [p('Grey')] },
        list: {
          '@type': 'slate',
          theme: 'grey',
          value: [{ type: 'ul', children: [li('One'), li('Two')] }],
        },
        introduction: {
          '@type': 'introduction',
          theme: 'grey',
          value: [p('Lead'), p('More')],
        },
        plain: { '@type': 'slate', value: [p('Plain')] },
      },
      blocks_layout: { items: ['text', 'list', 'introduction', 'plain'] },
    } as unknown as Content;

    const main = migrateContent(content).blocks?.[MAIN_REGION] as unknown as {
      value: { theme?: string; children: { text: string }[] }[];
    };

    expect(
      main.value.map(({ theme, children }) => [children[0].text, theme]),
    ).toEqual([
      ['Grey', 'grey'],
      ['One', 'grey'],
      ['Two', 'grey'],
      ['Lead', 'grey'],
      ['More', 'grey'],
      ['Plain', undefined],
    ]);
  });

  it('migrates title and legacy value blocks into the main region', () => {
    config.blocks = {
      blocksConfig: {},
    } as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        text: {
          '@type': 'slate',
          value: [{ type: 'p', children: [{ text: 'First block' }] }],
        },
        titleBlock: {
          '@type': 'title',
        },
      },
      blocks_layout: {
        items: ['text', 'titleBlock'],
      },
    };

    const migrated = migrateContent(content as unknown as Content);

    expect(migrated.blocks?.[MAIN_REGION]).toEqual({
      '@type': PLATE_TYPE,
      value: [
        {
          blockWidth: 'default',
          type: 'p',
          children: [{ text: 'First block' }],
        },
        {
          id: 'titleBlock',
          blockWidth: 'default',
          type: 'title',
          children: [{ text: 'Page title' }],
        },
      ],
    });
  });

  it('migrates legacy inline code and b elements into marks', () => {
    config.blocks = {
      blocksConfig: {},
    } as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        text: {
          '@type': 'slate',
          value: [
            {
              type: 'p',
              children: [
                { text: 'Run ' },
                { type: 'code', children: [{ text: 'make install' }] },
                { text: ' with ' },
                { type: 'b', children: [{ text: 'care' }] },
              ],
            },
          ],
        },
      },
      blocks_layout: {
        items: ['text'],
      },
    };

    const migrated = migrateContent(content as unknown as Content);

    expect(migrated.blocks?.[MAIN_REGION]).toEqual({
      '@type': PLATE_TYPE,
      value: [
        {
          blockWidth: 'default',
          type: 'p',
          children: [
            { text: 'Run ' },
            { text: 'make install', code: true },
            { text: ' with ' },
            { text: 'care', bold: true },
          ],
        },
      ],
    });
  });

  it('migrates legacy flat blockquotes into blockquote containers', () => {
    config.blocks = {
      blocksConfig: {},
    } as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        quote: {
          '@type': 'slate',
          value: [
            {
              type: 'blockquote',
              children: [
                { text: 'Quoted ' },
                {
                  type: 'link',
                  data: { url: 'https://plone.org' },
                  children: [{ text: 'text' }],
                },
              ],
            },
          ],
        },
      },
      blocks_layout: {
        items: ['quote'],
      },
    };

    const migrated = migrateContent(content as unknown as Content);
    const [blockquote] = (
      migrated.blocks?.[MAIN_REGION] as unknown as { value: any[] }
    ).value;

    expect(blockquote).toMatchObject({
      type: 'blockquote',
      children: [
        {
          type: 'p',
          children: [
            { text: 'Quoted ' },
            {
              type: 'a',
              url: 'https://plone.org',
              children: [{ text: 'text' }],
            },
          ],
        },
      ],
    });
    expect(blockquote.children).toHaveLength(1);
  });

  it('migrates volto-code-block blocks into Plate code blocks', () => {
    config.blocks = {
      blocksConfig: {},
    } as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        code: {
          '@type': 'codeBlock',
          code: 'const a = 1;\nconsole.log(a);',
          language: 'jsx',
          style: 'dark',
          caption_title: 'Example',
        },
      },
      blocks_layout: {
        items: ['code'],
      },
    };

    const migrated = migrateContent(content as unknown as Content);

    expect(migrated.blocks?.[MAIN_REGION]).toEqual({
      '@type': PLATE_TYPE,
      value: [
        {
          blockWidth: 'default',
          type: 'code_block',
          lang: 'javascript',
          children: [
            { type: 'code_line', children: [{ text: 'const a = 1;' }] },
            { type: 'code_line', children: [{ text: 'console.log(a);' }] },
          ],
        },
        {
          blockWidth: 'default',
          type: 'p',
          children: [{ text: 'Example', bold: true }],
        },
      ],
    });
  });

  it('wraps a codeBlock as a ploneBlock when an add-on registers one', () => {
    config.blocks = {
      blocksConfig: { codeBlock: { id: 'codeBlock' } },
    } as unknown as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        code: { '@type': 'codeBlock', code: 'x', language: 'python' },
      },
      blocks_layout: {
        items: ['code'],
      },
    };

    const migrated = migrateContent(content as unknown as Content);
    const value = (
      migrated.blocks?.[MAIN_REGION] as unknown as { value: unknown[] }
    ).value;

    expect(value).toHaveLength(1);
    expect(value[0]).toMatchObject({
      '@type': 'codeBlock',
      type: PLONE_BLOCK_TYPE,
    });
  });

  it('moves native blocks into the main region as ploneBlock nodes', () => {
    config.blocks = {
      blocksConfig: {
        listing: {},
        image: {},
        configuredWidth: {
          defaultBlockWidth: 'layout',
          blockSchema: {
            title: 'Configured width block',
            fieldsets: [],
            required: [],
            properties: {},
          },
        },
        schemaWidth: {
          blockSchema: {
            title: 'Schema width block',
            fieldsets: [],
            required: [],
            properties: {
              blockWidth: {
                widget: 'width',
                default: 'full',
                styleField: true,
              },
            },
          },
        },
      },
    } as unknown as typeof config.blocks;
    installMigrations();

    const content: TestContent = {
      '@id': 'http://example.com/',
      title: 'Page title',
      blocks: {
        titleBlock: {
          '@type': 'title',
        },
        listing: {
          '@type': 'listing',
          querystring: {
            criteria: [],
          },
        },
        image: {
          '@type': 'image',
          url: '/image',
          alt: 'Example image',
        },
        configuredWidth: {
          '@type': 'configuredWidth',
        },
        schemaWidth: {
          '@type': 'schemaWidth',
        },
        custom: {
          '@type': 'custom-unregistered',
          foo: 'bar',
        },
      },
      blocks_layout: {
        items: [
          'titleBlock',
          'listing',
          'image',
          'configuredWidth',
          'schemaWidth',
          'custom',
        ],
      },
    };

    const migrated = migrateContent(content as unknown as Content);

    expect(migrated.blocks?.[MAIN_REGION]).toEqual({
      '@type': PLATE_TYPE,
      value: [
        {
          id: 'titleBlock',
          blockWidth: 'default',
          type: 'title',
          children: [{ text: 'Page title' }],
        },
        {
          id: 'listing',
          '@type': 'listing',
          blockWidth: 'default',
          children: [{ text: '' }],
          querystring: {
            criteria: [],
          },
          type: PLONE_BLOCK_TYPE,
        },
        {
          id: 'image',
          '@type': 'image',
          alt: 'Example image',
          blockWidth: 'default',
          children: [{ text: '' }],
          type: PLONE_BLOCK_TYPE,
          url: '/image',
        },
        {
          id: 'configuredWidth',
          '@type': 'configuredWidth',
          blockWidth: 'layout',
          children: [{ text: '' }],
          type: PLONE_BLOCK_TYPE,
        },
        {
          id: 'schemaWidth',
          '@type': 'schemaWidth',
          blockWidth: 'full',
          children: [{ text: '' }],
          type: PLONE_BLOCK_TYPE,
        },
        // Not registered: kept with its data, as an unknown block.
        {
          id: 'custom',
          '@type': 'custom-unregistered',
          blockWidth: 'default',
          children: [{ text: '' }],
          foo: 'bar',
          type: PLONE_BLOCK_TYPE,
        },
      ],
    });
  });

  describe('blocks of Volto', () => {
    const migrateBlocks = (
      blocks: Record<string, unknown>,
      { blocksConfig = { image: {} }, ...fields }: Record<string, unknown> = {},
    ) => {
      config.blocks = { blocksConfig } as unknown as typeof config.blocks;
      installMigrations();
      const migrated = migrateContent({
        '@id': 'http://example.com/',
        title: 'Page title',
        blocks,
        blocks_layout: { items: Object.keys(blocks) },
        ...fields,
      } as unknown as Content);
      return (migrated.blocks?.[MAIN_REGION] as unknown as { value: any[] })
        .value;
    };
    const slate = (...value: unknown[]) => ({ '@type': 'slate', value });
    const p = (text: string) => ({ type: 'p', children: [{ text }] });

    it('migrates a grid, and the blocks in it', () => {
      const [grid, ...rest] = migrateBlocks({
        grid: {
          '@type': 'gridBlock',
          headline: 'Our work',
          blocks: {
            image: { '@type': 'image', url: '/image' },
            text: slate({
              type: 'p',
              children: [
                {
                  type: 'link',
                  data: { url: 'https://plone.org' },
                  children: [{ type: 'strong', children: [{ text: 'Plone' }] }],
                },
              ],
            }),
            empty: { '@type': 'empty' },
            custom: { '@type': 'custom', foo: 'bar' },
          },
          blocks_layout: { items: ['image', 'text', 'empty', 'custom'] },
        },
      });

      expect(rest).toEqual([]);
      expect(grid).toMatchObject({
        type: 'grid',
        id: 'grid',
        headline: 'Our work',
        blockWidth: 'default',
      });
      expect(grid.children).toMatchObject([
        { children: [{ type: PLONE_BLOCK_TYPE, id: 'image', url: '/image' }] },
        {
          children: [
            {
              type: 'p',
              children: [
                {
                  type: 'a',
                  url: 'https://plone.org',
                  children: [{ text: 'Plone', bold: true }],
                },
              ],
            },
          ],
        },
        { children: [{ type: 'p', children: [{ text: '' }] }] },
        {
          children: [{ type: PLONE_BLOCK_TYPE, '@type': 'custom', foo: 'bar' }],
        },
      ]);
    });

    it('migrates an accordion, with a grid in a panel', () => {
      const value = migrateBlocks({
        accordion: {
          '@type': 'accordion',
          data: {
            blocks: {
              one: {
                title: 'One',
                blocks: {
                  grid: {
                    '@type': 'gridBlock',
                    blocks: { text: slate(p('In a grid')) },
                    blocks_layout: { items: ['text'] },
                  },
                },
                blocks_layout: { items: ['grid'] },
              },
            },
            blocks_layout: { items: ['one'] },
          },
        },
      });

      expect(value).toMatchObject([
        {
          type: 'accordion',
          children: [
            {
              children: [
                { children: [{ text: 'One' }] },
                {
                  children: [
                    {
                      type: 'grid',
                      children: [{ children: [p('In a grid')] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);
    });

    it('migrates the description, the table and the table of contents', () => {
      const value = migrateBlocks(
        {
          description: { '@type': 'description' },
          toc: { '@type': 'toc' },
          table: {
            '@type': 'slateTable',
            table: { rows: [{ cells: [{ type: 'header', value: [p('A')] }] }] },
          },
        },
        { description: 'What it is about' },
      );

      expect(value).toMatchObject([
        p('What it is about'),
        { type: 'toc' },
        {
          type: 'table',
          children: [
            { type: 'tr', children: [{ type: 'th', children: [p('A')] }] },
          ],
        },
      ]);
    });

    it('gives an ID to the headings, for the table of contents', () => {
      const h2 = (text: string) => ({ type: 'h2', children: [{ text }] });
      const value = migrateBlocks({
        one: slate(h2('One')),
        two: slate(h2('Two'), p('Text'), { ...h2('Own'), id: 'own' }),
      });

      expect(value.map(({ id }) => id)).toEqual([
        'one',
        'two-0',
        undefined,
        'own',
      ]);
    });

    it('leaves out the blocks with nothing to show', () => {
      expect(
        migrateBlocks({
          description: { '@type': 'description' },
          newText: { '@type': 'slate' },
          grid: { '@type': 'gridBlock' },
          table: { '@type': 'slateTable', table: {} },
          code: { '@type': 'codeBlock', code: '' },
        }),
      ).toEqual([]);
    });

    it('keeps the block of an add-on that registers one of them', () => {
      const types = ['gridBlock', 'slateTable', 'toc', 'description'];
      const value = migrateBlocks(
        Object.fromEntries(types.map((type) => [type, { '@type': type }])),
        {
          blocksConfig: Object.fromEntries(types.map((type) => [type, {}])),
          description: 'Text',
        },
      );

      expect(value.map((node) => [node.type, node['@type']])).toEqual(
        types.map((type) => [PLONE_BLOCK_TYPE, type]),
      );
    });

    it('keeps an accordion block of another shape as an unknown block', () => {
      expect(
        migrateBlocks({ a: { '@type': 'accordion', panels: [] } }),
      ).toMatchObject([
        { type: PLONE_BLOCK_TYPE, '@type': 'accordion', panels: [] },
      ]);
    });

    it("doesn't keep a block that a migration leaves out with null", () => {
      config.registerUtility({
        name: 'dropAds',
        type: 'somersaultBlockMigration',
        method: ({ block }) => (block['@type'] === 'ad' ? null : []),
      });

      expect(migrateBlocks({ ad: { '@type': 'ad' } })).toEqual([]);
    });
  });

  describe('legacy __somersault__ block', () => {
    const legacyValue = [
      { type: 'title', children: [{ text: 'Stored title' }] },
      { type: 'p', children: [{ text: 'Stored text' }] },
    ];

    it('renames it to the main region with the plate type', () => {
      config.blocks = { blocksConfig: {} } as typeof config.blocks;
      installMigrations();

      const content: TestContent = {
        '@id': 'http://example.com/',
        title: 'Page title',
        blocks: {
          [SOMERSAULT_KEY]: {
            '@type': SOMERSAULT_KEY,
            value: legacyValue,
            discussions: { d1: {} },
          },
          a: {
            '@type': 'slate',
            value: [{ type: 'p', children: [{ text: 'Legacy block' }] }],
          },
        },
        blocks_layout: { items: [SOMERSAULT_KEY, 'a'] },
      };

      const migrated = migrateContent(content as unknown as Content);

      expect(migrated).toBe(content);
      expect(migrated.blocks_layout?.items).toEqual(['a']);
      expect(migrated.blocks?.[SOMERSAULT_KEY]).toBeUndefined();
      // The value is kept as stored, not rebuilt from the legacy blocks, and
      // any other data of the block travels with it.
      expect(migrated.blocks?.[MAIN_REGION]).toEqual({
        '@type': PLATE_TYPE,
        value: legacyValue,
        discussions: { d1: {} },
      });
    });

    it('keeps the main region and drops the legacy block when both exist', () => {
      config.blocks = { blocksConfig: {} } as typeof config.blocks;
      installMigrations();
      const mainValue = [{ type: 'p', children: [{ text: 'New' }] }];

      const content: TestContent = {
        '@id': 'http://example.com/',
        title: 'Page title',
        blocks: {
          [MAIN_REGION]: { '@type': PLATE_TYPE, value: mainValue },
          [SOMERSAULT_KEY]: { '@type': SOMERSAULT_KEY, value: legacyValue },
        },
        blocks_layout: { items: [] },
      };

      const migrated = migrateContent(content as unknown as Content);

      expect(migrated.blocks).toEqual({
        [MAIN_REGION]: { '@type': PLATE_TYPE, value: mainValue },
      });
    });

    it('is idempotent', () => {
      config.blocks = { blocksConfig: {} } as typeof config.blocks;
      installMigrations();

      const content: TestContent = {
        '@id': 'http://example.com/',
        title: 'Page title',
        blocks: {
          [SOMERSAULT_KEY]: { '@type': SOMERSAULT_KEY, value: legacyValue },
        },
        blocks_layout: { items: [] },
      };

      const once = structuredClone(
        migrateContent(content as unknown as Content),
      );
      const twice = migrateContent(content as unknown as Content);

      expect(twice).toEqual(once);
    });
  });
});
