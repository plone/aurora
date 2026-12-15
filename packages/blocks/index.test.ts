import type { ConfigType } from '@plone/registry';
import type { StyleFieldDefinitionUtility } from '@plone/types';
import { describe, expect, it, vi } from 'vitest';
import install from '.';

describe('blocks configuration', () => {
  it('registers configurable alignment and size definitions', () => {
    const utilities = new Map<string, StyleFieldDefinitionUtility>();
    const config = {
      settings: {},
      blocks: {
        blocksConfig: {},
      },
      registerUtility: vi.fn(
        ({
          name,
          method,
        }: {
          name: string;
          method: StyleFieldDefinitionUtility;
        }) => {
          utilities.set(name, method);
        },
      ),
    } as unknown as ConfigType;

    install(config);

    // Listings without "Paginate every" have Volto's page size.
    expect(config.settings.defaultPageSize).toBe(25);

    const utilityArgs = {
      data: { '@type': 'image' },
      blockType: 'image',
      fieldName: 'size',
    };

    expect(utilities.get('size')?.(utilityArgs)).toEqual(config.blocks.sizes);
    expect(
      utilities.get('align')?.({ ...utilityArgs, fieldName: 'align' }),
    ).toEqual(config.blocks.alignments);
    expect(config.blocks.sizes?.[2].style).toEqual({
      '--block-size': 'var(--block-size-large, 100%)',
    });
  });

  it('registers the block themes, in the shape of volto-light-theme', () => {
    const utilities = new Map<string, StyleFieldDefinitionUtility>();
    const config = {
      blocks: { blocksConfig: {} },
      registerUtility: vi.fn(
        ({
          name,
          method,
        }: {
          name: string;
          method: StyleFieldDefinitionUtility;
        }) => {
          utilities.set(name, method);
        },
      ),
    } as unknown as ConfigType;

    install(config);

    expect(config.blocks.themes.map((theme) => theme.name)).toEqual([
      'default',
      'grey',
    ]);
    // The default follows the page.
    expect(config.blocks.themes[0].style).toEqual({});
    expect(
      utilities.get('theme')?.({ data: {}, fieldName: 'theme' } as any),
    ).toBe(config.blocks.themes);
    // Blocks that have nothing to color offer no Theme.
    expect(config.blocks.plateBlocksConfig.hr.blockThemes).toBe(false);
    expect(config.blocks.plateBlocksConfig.title.blockThemes).toBe(false);
    expect(config.blocks.plateBlocksConfig.p.blockThemes).toBeUndefined();
  });

  it('installs without settings', () => {
    const config = {
      blocks: { blocksConfig: {} },
      registerUtility: vi.fn(),
    } as unknown as ConfigType;

    expect(() => install(config)).not.toThrow();
  });
});
