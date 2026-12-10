import config from '@plone/registry';

/** The part of an item that its link needs: its URL and its `@type`. */
export type LinkableItem = { '@id': string; '@type'?: string };

/**
 * The link to an item. An anonymous visitor gets the file itself for the
 * types in `config.settings.viewableInBrowserObjects`, which open in the
 * browser, and for those in `config.settings.downloadableObjects`, which
 * download. The viewable list wins when a type is in both. Everyone else, and
 * every other type, gets the item's `@id`.
 *
 * @param item - The item, with its `@id` and `@type`.
 * @param anonymous - Whether the visitor is anonymous.
 * @returns The item's `@id`, or its file's URL below it.
 */
export function getItemHref(item: LinkableItem, anonymous: boolean): string {
  const type = item['@type'];
  if (!anonymous || !type) return item['@id'];
  if (config.settings.viewableInBrowserObjects?.includes(type)) {
    return `${item['@id']}/@@display-file/file`;
  }
  if (config.settings.downloadableObjects?.includes(type)) {
    return `${item['@id']}/@@download/file`;
  }
  return item['@id'];
}
