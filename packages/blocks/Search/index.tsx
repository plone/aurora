import React from 'react';
import type { BlockConfigBase } from '@plone/types';
import { SearchIcon } from '@plone/icons';
import DateRangeFacet from './facets/DateRangeFacet';
import SelectFacet from './facets/SelectFacet';
import ToggleFacet from './facets/ToggleFacet';
import ValuesFacet from './facets/ValuesFacet';
import { FacetsLeftSide, FacetsRightSide } from './layouts/SideLayout';
import { FacetsTopSide } from './layouts/TopLayout';
import { SearchSchema } from './schema';

const SearchBlockInfo = {
  id: 'search',
  title: 'Search',
  view: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './SearchBlockView'),
  ),
  edit: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './SearchBlockEdit'),
  ),
  blockSchema: SearchSchema,
  // The layouts, with the ids of Volto.
  variations: [
    {
      id: 'facetsRightSide',
      title: 'Filters on the right',
      isDefault: true,
      template: FacetsRightSide,
    },
    {
      id: 'facetsLeftSide',
      title: 'Filters on the left',
      template: FacetsLeftSide,
    },
    {
      id: 'facetsTopSide',
      title: 'Filters at the top',
      template: FacetsTopSide,
    },
  ],
  extensions: {
    // The types of filters, with the ids of Volto.
    facetWidgets: {
      types: [
        {
          id: 'selectFacet',
          title: 'Menu',
          isDefault: true,
          kind: 'values',
          template: SelectFacet,
        },
        {
          id: 'checkboxFacet',
          title: 'List',
          kind: 'values',
          template: ValuesFacet,
        },
        {
          id: 'daterangeFacet',
          title: 'Dates',
          kind: 'dateRange',
          template: DateRangeFacet,
        },
        {
          id: 'toggleFacet',
          title: 'Yes or no',
          kind: 'boolean',
          template: ToggleFacet,
        },
      ],
    },
  },
  icon: SearchIcon,
  category: 'common',
  defaultBlockWidth: 'default',
} satisfies Partial<BlockConfigBase>;

export default SearchBlockInfo;
