import type { ConfigType } from '@plone/registry';
import type { BlockConfigBase } from '@plone/types';

import ImageBlockInfo from './Image';
import VideoBlockInfo from './Video';
import TeaserBlockInfo from './Teaser';
import ListingBlockInfo from './Listing';
import MapsBlockInfo from './Maps';
import { DEFAULT_PAGE_SIZE } from './Listing/pagination';
import { defaultLayoutSettings } from './helpers/imageSizes';

export default function install(config: ConfigType) {
  // @ts-expect-error this is a quick hack for now
  // Initializing blocksConfig to empty.
  // We of course are assuming that this package will be installed before any
  // other package that wants to add blocks.
  config.blocks.blocksConfig = {};
  // The pixel widths of the layout, for the `sizes` attribute of images.
  // Keep them in step with the theme's container width tokens.
  if (config.settings) {
    // The page size of the listings without "Paginate every", as in Volto.
    config.settings.defaultPageSize ??= DEFAULT_PAGE_SIZE;
    config.settings.layout = {
      ...defaultLayoutSettings,
      ...config.settings.layout,
    };
  }
  config.blocks.widths = [
    {
      style: {
        '--block-width': 'var(--narrow-container-width)',
      },
      name: 'narrow',
      label: 'Narrow',
    },
    {
      style: {
        '--block-width': 'var(--default-container-width)',
      },
      name: 'default',
      label: 'Default',
    },
    {
      style: {
        '--block-width': 'var(--layout-container-width)',
      },
      name: 'layout',
      label: 'Layout',
    },
    {
      style: {
        '--block-width': '100%',
      },
      name: 'full',
      label: 'Full Width',
    },
  ];
  config.blocks.alignments = [
    {
      name: 'left',
      label: 'Left',
      style: {
        '--block-float': 'left',
        '--block-margin':
          '0 var(--block-inline-gap, 1rem) var(--block-block-gap, 1rem) 0',
      },
    },
    {
      name: 'center',
      label: 'Center',
      style: {
        '--block-float': 'none',
        '--block-margin': '0 auto',
      },
    },
    {
      name: 'right',
      label: 'Right',
      style: {
        '--block-float': 'right',
        '--block-margin':
          '0 0 var(--block-block-gap, 1rem) var(--block-inline-gap, 1rem)',
      },
    },
  ];
  config.blocks.sizes = [
    {
      name: 's',
      label: 'Small',
      style: {
        '--block-size': 'var(--block-size-small, 25%)',
      },
    },
    {
      name: 'm',
      label: 'Medium',
      style: {
        '--block-size': 'var(--block-size-medium, 50%)',
      },
    },
    {
      name: 'l',
      label: 'Large',
      style: {
        '--block-size': 'var(--block-size-large, 100%)',
      },
    },
  ];

  // The block themes: the first one is the default. `default` has no style, so
  // a block without a theme follows the page, its skin and its color mode.
  // `grey` points at the roles, so a skin recolors it;
  // `--theme-high-contrast-color` is for what sits on it, such as the cards of
  // a teaser.
  config.blocks.themes = [
    { name: 'default', label: 'Default', style: {} },
    {
      name: 'grey',
      label: 'Grey',
      style: {
        '--theme-color': 'var(--secondary)',
        '--theme-foreground-color': 'var(--secondary-foreground)',
        '--theme-high-contrast-color': 'var(--popover)',
      },
    },
  ];

  config.blocks.blocksConfig.image =
    ImageBlockInfo as unknown as BlockConfigBase;
  config.blocks.blocksConfig.teaser =
    TeaserBlockInfo as unknown as BlockConfigBase;
  config.blocks.blocksConfig.video =
    VideoBlockInfo as unknown as BlockConfigBase;
  config.blocks.blocksConfig.listing =
    ListingBlockInfo as unknown as BlockConfigBase;
  config.blocks.blocksConfig.maps = MapsBlockInfo as unknown as BlockConfigBase;

  // The sections of the block chooser and the "/" menu, in their order. A
  // block's `group` is the id of its section: `common`, unless it says another.
  config.blocks.groupBlocksOrder = [
    {
      id: 'mostUsed',
      title: { id: 'plate.blockInsert.mostUsed', defaultMessage: 'Most used' },
    },
    {
      id: 'common',
      title: { id: 'plate.slashMenu.groups.blocks', defaultMessage: 'Blocks' },
    },
    {
      id: 'layout',
      title: { id: 'plate.blockInsert.layout', defaultMessage: 'Layout' },
    },
    {
      id: 'text',
      title: {
        id: 'plate.slashMenu.groups.textBlocks',
        defaultMessage: 'Text blocks',
      },
    },
  ];

  // The order of the blocks in the block chooser and the "/" menu, inside each
  // of their sections. It doesn't depend on the language, as an alphabetical
  // one would. The blocks that aren't here go last.
  config.blocks.blocksOrder = [
    // Most used
    'p',
    'image',
    'teaser',
    'grid',
    // Blocks
    'video',
    'listing',
    'maps',
    // Layout
    'accordion',
    'action_three_columns',
    'toc',
    // Text blocks
    'title',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'disc',
    'decimal',
    'todo',
    'blockquote',
    'table',
    'code_block',
    'callout',
    'toggle',
  ];

  // `group` is the section of the block in the chooser, and `category` is for
  // its styles.
  const plateBlocksConfig = {
    p: {
      category: 'text',
      group: 'text',
      mostUsed: true,
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h1: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h2: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h3: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h4: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h5: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    h6: {
      category: 'text',
      group: 'text',
      blockWidth: {
        defaultWidth: 'narrow',
        widths: ['narrow'],
      },
    },
    blockquote: {
      category: 'text',
      group: 'text',
    },
    hr: {
      category: 'separator',
      // A separator has nothing to color.
      blockThemes: false,
    },
    code_block: {
      category: 'text',
      group: 'text',
    },
    toggle: {
      category: 'text',
      group: 'text',
    },
    title: {
      category: 'text',
      group: 'text',
      // The title belongs to the page, not to a band of its own.
      blockThemes: false,
      blockWidth: {
        defaultWidth: 'default',
        widths: ['default'],
      },
    },
    toc: {
      category: 'navigation',
      group: 'layout',
      blockWidth: {
        defaultWidth: 'default',
        widths: ['layout', 'default', 'narrow'],
      },
    },
    callout: {
      category: 'common',
      group: 'text',
    },
    table: {
      category: 'common',
      group: 'text',
      blockWidth: {
        defaultWidth: 'default',
        // `medium` is a step that only tables have, styled by `@plone/plate`.
        widths: ['default', 'medium', 'layout', 'full'],
      },
    },
    column_group: {
      category: 'layout',
      group: 'layout',
    },
    column: {
      category: 'layout',
      // A column is a part of its column group, which has the theme.
      blockThemes: false,
    },
    accordion: {
      category: 'layout',
      group: 'layout',
    },
    grid: {
      category: 'layout',
      group: 'layout',
      mostUsed: true,
    },
  };

  config.blocks.plateBlocksConfig = plateBlocksConfig;
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'blockWidth',
    method: () => config.blocks.widths ?? [],
  });
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'align',
    method: () => config.blocks.alignments ?? [],
  });
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'theme',
    method: () => config.blocks.themes ?? [],
  });
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'size',
    method: () => config.blocks.sizes ?? [],
  });

  return config;
}
