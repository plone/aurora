import type { ConfigType } from '@plone/registry';
import type { BlockConfigBase } from '@plone/types';
import ChristmasBannerBlockInfo from './blocks/ChristmasBanner';
import SeasonGreeting from './slots/SeasonGreeting';

/**
 * A theme on top of Agave, with three skins. Its styles set Agave's and the
 * contract's token values, and style its own blocks and the page frame. It
 * also registers a Plone block, a Plate block (`config/plate-*.tsx`) and a
 * slot built with Tailwind and shadcn components. The app loads it after
 * Agave only when the `PLONE_XMAS_THEME` environment variable is set at
 * build time.
 */
export default function install(config: ConfigType) {
  config.blocks.blocksConfig.christmasBanner =
    ChristmasBannerBlockInfo as unknown as BlockConfigBase;

  config.blocks.plateBlocksConfig.alert = {
    category: 'common',
  };

  config.registerSlotComponent({
    name: 'SeasonGreeting',
    slot: 'aboveContent',
    component: SeasonGreeting,
  });

  return config;
}
