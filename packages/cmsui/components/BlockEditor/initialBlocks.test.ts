import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import {
  getConfigBlocksValue,
  getDefaultBlocksValue,
  getInitialBlocksValue,
  getMainRegionValue,
  getSchemaBlocksValue,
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

const schemaWithVoltoDefault = {
  properties: {
    blocks: {
      default: {
        'title-1': { '@type': 'title' },
        'text-1': {
          '@type': 'slate',
          value: [{ type: 'p', children: [{ text: 'From the backend' }] }],
        },
      },
    },
    blocks_layout: { default: { items: ['title-1', 'text-1'] } },
  },
};

// Stands in for Plone Aurora's `migrateContent`: one node per block.
const fakeNormalizer = vi.fn((content: Content) => {
  const blocks = content.blocks as Record<string, Record<string, any>>;
  content.blocks.main = {
    '@type': 'plate',
    value: content.blocks_layout.items.flatMap((id) =>
      blocks[id]['@type'] === 'title'
        ? [{ type: 'title', children: [{ text: content.title }] }]
        : blocks[id].value,
    ),
  } as any;
  return content;
});

describe('initial blocks', () => {
  let blocks: typeof config.blocks;
  let utilities: typeof config.utilities;

  beforeEach(() => {
    blocks = config.blocks;
    utilities = config.utilities;
    config.blocks = { ...blocks, initialBlocks: {} } as typeof config.blocks;
    config.utilities = { ...utilities };
    config.registerUtility({
      name: 'default',
      type: 'contentNormalizer',
      method: fakeNormalizer,
    });
  });

  afterEach(() => {
    config.blocks = blocks;
    config.utilities = utilities;
    vi.restoreAllMocks();
    fakeNormalizer.mockClear();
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
    it('converts a Volto-shaped default with the normalizer', () => {
      expect(
        getSchemaBlocksValue({
          type: 'Document',
          schema: schemaWithVoltoDefault,
          title: 'A page',
        }),
      ).toEqual([
        { type: 'title', children: [{ text: 'A page' }] },
        { type: 'p', children: [{ text: 'From the backend' }] },
      ]);
    });

    it('leaves the schema untouched', () => {
      const before = structuredClone(schemaWithVoltoDefault);
      getSchemaBlocksValue({
        type: 'Document',
        schema: schemaWithVoltoDefault,
      });
      expect(schemaWithVoltoDefault).toEqual(before);
    });

    it('reads a default that already has a main region', () => {
      config.utilities = { ...utilities };
      expect(
        getSchemaBlocksValue({
          type: 'Document',
          schema: {
            properties: {
              blocks: {
                default: { main: { '@type': 'plate', value: configValue } },
              },
            },
          },
        }),
      ).toEqual(configValue);
    });

    it('returns nothing without a default, or with an empty one', () => {
      expect(
        getSchemaBlocksValue({ type: 'Document', schema: { properties: {} } }),
      ).toBeUndefined();
      expect(
        getSchemaBlocksValue({
          type: 'Document',
          schema: { properties: { blocks: { default: {} } } },
        }),
      ).toBeUndefined();
      expect(fakeNormalizer).not.toHaveBeenCalled();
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
      config.blocks.initialBlocks = {
        Document: [{ '@type': 'title' }, { '@type': 'slate' }],
      };
      expect(getConfigBlocksValue('Document')).toBeUndefined();
      config.blocks.initialBlocks = { Event: ['title', 'slate'] };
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
          schema: schemaWithVoltoDefault,
        })?.[1],
      ).toEqual({ type: 'p', children: [{ text: 'From the backend' }] });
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
