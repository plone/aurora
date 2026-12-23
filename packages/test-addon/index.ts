import { composeSchema } from '@plone/helpers';
import type { ConfigType } from '@plone/registry';
import type { BlockConfigBase } from '@plone/types';
import EnhancedTestBlockInfo, { addTone, TEST_TONES } from './EnhancedTest';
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
  config.blocks.blocksConfig.enhancedTest =
    EnhancedTestBlockInfo as unknown as BlockConfigBase;

  // A Plate.js block with a schema enhancer: a level 6 heading, which no
  // other test uses.
  const { plateBlocksConfig } = config.blocks;
  plateBlocksConfig.h6 = {
    ...plateBlocksConfig.h6,
    schemaEnhancer: composeSchema(
      plateBlocksConfig.h6?.schemaEnhancer,
      addTone,
    ),
  };
  config.registerUtility({
    type: 'styleFieldDefinition',
    name: 'testTone',
    method: () => TEST_TONES,
  });

  return config;
}
