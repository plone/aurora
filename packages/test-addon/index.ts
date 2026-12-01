import type { ConfigType } from '@plone/registry';
import type { BlockConfigBase } from '@plone/types';
import ObjectListTestBlockInfo from './ObjectListTest';
import ShadcnTestBlockInfo from './ShadcnTest';

/**
 * Registers what the acceptance and visual regression tests need, and the
 * core doesn't ship. The app only loads this add-on when the
 * `PLONE_TEST_ADDON` environment variable is set at build time.
 */
export default function install(config: ConfigType) {
  config.blocks.blocksConfig.objectListTest =
    ObjectListTestBlockInfo as unknown as BlockConfigBase;
  config.blocks.blocksConfig.shadcnTest =
    ShadcnTestBlockInfo as unknown as BlockConfigBase;

  // TEMPORARY: Agave's skin tuner opens over the toolbar and breaks the
  // tests. Remove with SkinTuner in @plone/agave. `getSlotComponent` throws
  // when the slot or the component isn't registered, as in the builds
  // without Agave.
  try {
    if (config.getSlotComponent('belowContent', 'SkinTuner').length) {
      config.unRegisterSlotComponent('belowContent', 'SkinTuner', 0);
    }
  } catch {
    // No SkinTuner to hide.
  }
  return config;
}
