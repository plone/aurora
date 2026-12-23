import type { Brain } from '@plone/types';
import config from '@plone/registry';
import { getItemHref } from '@plone/helpers';
import { useIsAnonymous } from '@plone/layout/helpers/useIsAnonymous';

/**
 * The title of an item of a listing, as a link to it. In the editor it isn't
 * a link, so a click doesn't leave the page.
 */
const ListingItemLink = ({
  item,
  isEditMode,
}: {
  item: Brain;
  isEditMode?: boolean;
}) => {
  const Link = config.getComponent('Link').component!;
  const isAnonymous = useIsAnonymous();
  const title = item.title || item.id;

  return isEditMode ? (
    title
  ) : (
    <Link href={getItemHref(item, isAnonymous)}>{title}</Link>
  );
};

export default ListingItemLink;
