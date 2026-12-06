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
  defaultBlockWidth: 'default',
  getSizes: getTeaserBlockSizes,
} satisfies Partial<BlockConfigBase>;

export default TeaserBlockInfo;
