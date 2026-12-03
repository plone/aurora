import type { BlockConfigBase } from '@plone/types';
import ChristmasBannerView from './ChristmasBannerView';
import { ChristmasBannerSchema } from './schema';

/**
 * A greeting in a coloured band. The editor shows the view, and the
 * settings sidebar edits its texts and variant.
 */
const ChristmasBannerBlockInfo = {
  id: 'christmasBanner',
  title: 'Christmas banner',
  view: ChristmasBannerView,
  edit: ChristmasBannerView,
  category: 'common',
  blockSchema: ChristmasBannerSchema,
} satisfies Partial<BlockConfigBase>;

export default ChristmasBannerBlockInfo;
