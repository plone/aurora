import type { ConfigType } from '@plone/registry';
import SkinTuner from './SkinTuner';

/**
 * Registers the skin tuner below the content of the Public UI. Only demo
 * sites add this add-on, after `@plone/agave`, whose skins it tunes.
 */
export default function install(config: ConfigType) {
  config.registerSlotComponent({
    name: 'SkinTuner',
    slot: 'belowContent',
    component: SkinTuner,
  });

  return config;
}
