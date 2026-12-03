import type { BlockConfigBase } from '@plone/types';
import ShadcnTestView from './ShadcnTestView';

/**
 * A block that renders @plone/plate's shadcn components, the ones the
 * shadcn CLI generated, so the tests can check they follow the theme's
 * skin. It's restricted, so it never shows in the block chooser: the tests
 * create it in the page's data.
 */
const ShadcnTestBlockInfo = {
  id: 'shadcnTest',
  title: 'shadcn test',
  view: ShadcnTestView,
  edit: ShadcnTestView,
  category: 'common',
  restricted: true,
} satisfies Partial<BlockConfigBase>;

export default ShadcnTestBlockInfo;
