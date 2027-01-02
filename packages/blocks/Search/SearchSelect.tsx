import type { ComponentProps } from 'react';
import { ChevrondownIcon } from '@plone/icons';

/** A menu of the browser, with the arrow of the other menus of the block. */
const SearchSelect = (props: ComponentProps<'select'>) => (
  <span className="block-search__select">
    <select className="block-search__control" {...props} />
    <ChevrondownIcon aria-hidden />
  </span>
);

export default SearchSelect;
