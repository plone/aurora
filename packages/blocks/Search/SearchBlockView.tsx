import type { BlockViewProps, SearchBlockFormData } from '@plone/types';
import { usePageNavigation } from '@plone/layout/helpers/usePageNavigation';
import { migrateSearchData } from './migration';
import SearchBlock from './SearchBlock';

/**
 * The published search block. The server gives it the results and the filters
 * for the address, and each choice of the visitor is another address.
 */
const SearchBlockView = (props: BlockViewProps) => {
  const { navigate, isLoading } = usePageNavigation();
  const data = migrateSearchData(props.data as SearchBlockFormData);
  if (!data.search) return null;

  return (
    <SearchBlock
      data={data}
      variation={props.variation}
      state={data.search}
      navigate={navigate}
      isLoading={isLoading}
    />
  );
};

export default SearchBlockView;
