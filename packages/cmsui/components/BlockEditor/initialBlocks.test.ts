import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import {
  getConfigBlocksValue,
  getDefaultBlocksValue,
  getInitialBlocksValue,
  getInitialFocusPath,
  getMainRegionValue,
  getSchemaBlocksValue,
  schemaHasBlocks,
} from './initialBlocks';

const configValue = [
  { type: 'title', children: [{ text: '' }] },
  {
    type: 'ploneBlock',
    '@type': 'leadimage',
    children: [{ text: '' }],
  },
  { type: 'p', children: [{ text: 'My default text' }] },
];

const schemaWithPlateDefault = {
  properties: {
    blocks: {
      default: {
        main: {
          '@type': 'plate',
          value: [{ type: 'p', children: [{ text: 'From the backend' }] }],
        },
      },
    },
  },
};

const schemaWithVoltoDefault = {
  properties: {
    blocks: {
      default: {
        'title-1': { '@type': 'title' },
        'text-1': { '@type': 'slate', value: [] },
      },
    },
    blocks_layout: { default: { items: ['title-1', 'text-1'] } },
  },
};

describe('initial blocks', () => {
  let blocks: typeof config.blocks;

  beforeEach(() => {
    blocks = config.blocks;
    config.blocks = { ...blocks, initialBlocks: {} } as typeof config.blocks;
  });

  afterEach(() => {
    config.blocks = blocks;
    vi.restoreAllMocks();
  });

  describe('schemaHasBlocks', () => {
    it('finds the blocks field of the schema', () => {
      expect(
        schemaHasBlocks({
          properties: { title: {}, blocks: {}, blocks_layout: {} },
        }),
      ).toBe(true);
    });

    it('finds none in a type without blocks, or without properties', () => {
      expect(schemaHasBlocks({ properties: { title: {}, file: {} } })).toBe(
        false,
      );
      expect(schemaHasBlocks({})).toBe(false);
    });
  });

  describe('getMainRegionValue', () => {
    it('returns the value of a non-empty main region', () => {
      const content = {
        blocks: { main: { '@type': 'plate', value: configValue } },
      } as unknown as Content;
      expect(getMainRegionValue(content)).toEqual(configValue);
    });

    it('returns nothing for an empty or missing main region', () => {
      expect(
        getMainRegionValue({
          blocks: { main: { '@type': 'plate', value: [] } },
        } as unknown as Content),
      ).toBeUndefined();
      expect(
        getMainRegionValue({ blocks: {} } as unknown as Content),
      ).toBeUndefined();
    });
  });

  describe('getSchemaBlocksValue', () => {
    it('returns a copy of a default with a main region', () => {
      const value = getSchemaBlocksValue({ schema: schemaWithPlateDefault });
      const stored = schemaWithPlateDefault.properties.blocks.default.main;
      expect(value).toEqual(stored.value);
      expect(value).not.toBe(stored.value);
    });

    it('ignores a default with the blocks of the classic editor', () => {
      expect(
        getSchemaBlocksValue({ schema: schemaWithVoltoDefault }),
      ).toBeUndefined();
    });

    it('returns nothing without a default, or with an empty one', () => {
      expect(
        getSchemaBlocksValue({ schema: { properties: {} } }),
      ).toBeUndefined();
      expect(
        getSchemaBlocksValue({
          schema: { properties: { blocks: { default: {} } } },
        }),
      ).toBeUndefined();
    });
  });

  describe('getConfigBlocksValue', () => {
    it('returns a copy of the Plate document of the content type', () => {
      config.blocks.initialBlocks = { Document: configValue };
      const value = getConfigBlocksValue('Document');
      expect(value).toEqual(configValue);
      expect(value).not.toBe(configValue);
    });

    it('returns nothing for another content type', () => {
      config.blocks.initialBlocks = { Document: configValue };
      expect(getConfigBlocksValue('News Item')).toBeUndefined();
    });

    it('ignores a Volto-shaped list, with a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      // Volto's shapes, which the registry types do not allow.
      config.blocks.initialBlocks = {
        Document: [{ '@type': 'title' }, { '@type': 'slate' }],
      } as any;
      expect(getConfigBlocksValue('Document')).toBeUndefined();
      config.blocks.initialBlocks = { Event: ['title', 'slate'] } as any;
      expect(getConfigBlocksValue('Event')).toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(2);
    });
  });

  describe('getInitialBlocksValue', () => {
    it('prefers the schema default to the configuration', () => {
      config.blocks.initialBlocks = { Document: configValue };
      expect(
        getInitialBlocksValue({
          type: 'Document',
          schema: schemaWithPlateDefault,
        }),
      ).toEqual([{ type: 'p', children: [{ text: 'From the backend' }] }]);
    });

    it('uses the configuration when the schema default is in Volto shape', () => {
      config.blocks.initialBlocks = { Document: configValue };
      expect(
        getInitialBlocksValue({
          type: 'Document',
          schema: schemaWithVoltoDefault,
        }),
      ).toEqual(configValue);
    });

    it('falls back to the configuration', () => {
      config.blocks.initialBlocks = { Document: configValue };
      expect(
        getInitialBlocksValue({ type: 'Document', schema: { properties: {} } }),
      ).toEqual(configValue);
    });

    it('writes the title into an empty title node', () => {
      config.blocks.initialBlocks = { Document: configValue };
      expect(
        getInitialBlocksValue({
          type: 'Document',
          schema: { properties: {} },
          title: 'A page',
        })?.[0],
      ).toEqual({ type: 'title', children: [{ text: 'A page' }] });
    });

    it('keeps a title node that holds only a link', () => {
      const linkTitle = {
        type: 'title',
        children: [
          { text: '' },
          { type: 'a', url: '/', children: [{ text: 'Home' }] },
          { text: '' },
        ],
      };
      config.blocks.initialBlocks = { Document: [linkTitle] };
      expect(
        getInitialBlocksValue({
          type: 'Document',
          schema: { properties: {} },
          title: 'A page',
        }),
      ).toEqual([linkTitle]);
    });

    it('keeps a title node with only a mention when there is no title', () => {
      const mentionTitle = {
        type: 'title',
        children: [
          { text: '' },
          { type: 'mention', value: 'Ann', children: [{ text: '' }] },
          { text: '' },
        ],
      };
      config.blocks.initialBlocks = { Document: [mentionTitle] };
      expect(
        getInitialBlocksValue({ type: 'Document', schema: { properties: {} } }),
      ).toEqual([mentionTitle]);
    });

    it('writes the title into the first title node only', () => {
      const emptyTitle = { type: 'title', children: [{ text: '' }] };
      config.blocks.initialBlocks = { Document: [emptyTitle, emptyTitle] };
      expect(
        getInitialBlocksValue({
          type: 'Document',
          schema: { properties: {} },
          title: 'A page',
        }),
      ).toEqual([
        { type: 'title', children: [{ text: 'A page' }] },
        emptyTitle,
      ]);
    });

    it('returns nothing when neither gives a value', () => {
      expect(
        getInitialBlocksValue({ type: 'Document', schema: { properties: {} } }),
      ).toBeUndefined();
    });
  });

  it('getDefaultBlocksValue is a title and an empty paragraph', () => {
    expect(getDefaultBlocksValue('A page')).toEqual([
      { type: 'title', children: [{ text: 'A page' }] },
      { type: 'p', children: [{ text: '' }] },
    ]);
  });
});

describe('getInitialFocusPath', () => {
  const value = [
    { type: 'title', children: [{ text: 'Hello' }] },
    {
      type: 'ploneBlock',
      '@type': 'leadimage',
      children: [{ text: '' }],
    },
    {
      type: 'column-group',
      children: [
        {
          type: 'column',
          children: [{ type: 'p', children: [{ text: 'Inside' }] }],
        },
      ],
    },
    { type: 'p', children: [{ text: 'My text' }] },
  ] as any;

  it('finds the first top-level node of the type', () => {
    expect(getInitialFocusPath(value, 'title')).toEqual([0]);
  });

  it('finds the first ploneBlock whose block has the @type', () => {
    expect(getInitialFocusPath(value, 'leadimage')).toEqual([1]);
  });

  it('finds a node nested in a container, in document order', () => {
    expect(getInitialFocusPath(value, 'p')).toEqual([2, 0, 0]);
  });

  it('matches a node by its own type, a ploneBlock node included', () => {
    expect(getInitialFocusPath(value, 'ploneBlock')).toEqual([1]);
  });

  it('returns undefined when no node matches', () => {
    expect(getInitialFocusPath(value, 'teaser')).toBeUndefined();
    expect(getInitialFocusPath([], 'title')).toBeUndefined();
  });
});
