import React from 'react';
import type { BlockConfigBase } from '@plone/types';
import { LinkIcon } from '@plone/icons';
import { TeaserSchema } from './schema';
import { getTeaserBlockSizes } from './utils';

const TeaserBlockInfo = {
  id: 'teaser',
  title: 'Teaser',
  view: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './TeaserBlockView'),
  ),
  edit: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './TeaserBlockEdit'),
  ),
  settingsActions: React.lazy(
    () =>
      import(/* webpackChunkName: "plone-blocks" */ './TeaserSettingsActions'),
  ),
  category: 'teaser',
  blockSchema: TeaserSchema,
  icon: LinkIcon,
  mostUsed: true,
  defaultBlockWidth: 'default',
  getSizes: getTeaserBlockSizes,
  // The teaser's own `align`: it only says where the image goes, so it
  // takes none of the float and margin of the shared `align` of images.
  styleDefinitions: {
    align: [
      { name: 'left', label: 'Left', style: undefined },
      { name: 'right', label: 'Right', style: undefined },
      { name: 'center', label: 'Center', style: undefined },
    ],
  },
} satisfies Partial<BlockConfigBase>;

export default TeaserBlockInfo;
