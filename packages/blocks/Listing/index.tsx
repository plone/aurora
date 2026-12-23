import React from 'react';
import type { BlockConfigBase } from '@plone/types';
import { ListIcon } from '@plone/icons';
import DefaultTemplate from './DefaultTemplate';
import { ListingSchema } from './schema';
import SummaryTemplate from './SummaryTemplate';

const ListingBlockInfo = {
  id: 'listing',
  title: 'Listing',
  view: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './ListingBlockView'),
  ),
  edit: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './ListingBlockEdit'),
  ),
  blockSchema: ListingSchema,
  variations: [
    {
      id: 'default',
      title: 'Default',
      isDefault: true,
      template: DefaultTemplate,
    },
    {
      id: 'summary',
      title: 'Summary',
      template: SummaryTemplate,
    },
  ],
  icon: ListIcon,
  category: 'common',
  defaultBlockWidth: 'default',
} satisfies Partial<BlockConfigBase>;

export default ListingBlockInfo;
