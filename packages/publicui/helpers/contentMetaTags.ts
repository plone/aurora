import type { MetaDescriptor } from 'react-router';
import type { Content, GetSiteResponse, Image } from '@plone/types';
import config from '@plone/registry';

export interface ContentMetaTagsArgs {
  /** The content at the current path, with its URLs flattened to the app. */
  content: Content;
  /** The `@site` data of the site. */
  site?: Partial<GetSiteResponse> | null;
  /**
   * The origin that visitors reach the site at, for example
   * `https://www.example.com`. The tags carry absolute URLs.
   */
  publicURL: string;
  /** Whether the site is multilingual (`plone.app.multilingual`). */
  multilingual?: boolean;
}

declare module '@plone/types' {
  interface UtilityTypeMap {
    /**
     * A `contentMetaTags` utility adds tags to the head of a public content
     * page, for example the structured data (JSON-LD) of a content type:
     *
     * ```ts
     * config.registerUtility({
     *   name: 'event-structured-data',
     *   type: 'contentMetaTags',
     *   method: ({ content, publicURL }) =>
     *     content['@type'] === 'Event'
     *       ? [{ 'script:ld+json': { '@context': 'https://schema.org', ... } }]
     *       : [],
     * });
     * ```
     *
     * Every utility runs for every content page, so it checks the content
     * itself. Its tags follow the default ones, and a tag with the same
     * `name`, `property` or `rel` replaces the default one.
     */
    contentMetaTags: (args: ContentMetaTagsArgs) => MetaDescriptor[];
  }
}

const OPENGRAPH_IMAGE_SCALES = ['great', 'larger', 'large'] as const;

/**
 * Makes an app URL (`/en/news`) absolute with the public origin. Absolute
 * URLs, like a canonical URL that points to another site, stay as they are.
 */
export function toAbsoluteURL(publicURL: string, url: string) {
  if (!url.startsWith('/') || url.startsWith('//')) return url;
  return `${publicURL.replace(/\/+$/, '')}${url}`;
}

/**
 * Plone's language codes (`pt-br`) as BCP 47 tags (`pt-BR`), which `hreflang`
 * takes.
 */
export function toLanguageTag(language: string) {
  const [primary, region] = language.split(/[-_]/);
  return region
    ? `${primary.toLowerCase()}-${region.toUpperCase()}`
    : primary.toLowerCase();
}

/** Plone's language codes (`pt-br`) as Open Graph locales (`pt_BR`). */
export function toOpenGraphLocale(language: string) {
  return toLanguageTag(language).replace('-', '_');
}

function contentLanguage(content: Content): string | undefined {
  const language = content.language as { token?: string } | string | undefined;
  const token = typeof language === 'string' ? language : language?.token;
  return token || undefined;
}

type ImageInfo = Pick<Image, 'download' | 'width' | 'height' | 'scales'>;

/** The largest scale of an image that suits Open Graph, or the original. */
function openGraphScale(
  image: ImageInfo,
  prefix = '',
): { download: string; width?: number; height?: number } {
  for (const name of OPENGRAPH_IMAGE_SCALES) {
    const scale = image.scales?.[name];
    if (scale?.download) return { ...scale, download: prefix + scale.download };
  }
  return { ...image, download: prefix + image.download };
}

/**
 * The image of a `preview_image_link` relation (`plone.volto`, Plone 6.1 and
 * Nick): a summary of the linked Image, whose `image_scales` have URLs
 * relative to it. Plone serializes the relation as one summary, Nick as a
 * list with one summary: the first item of a list counts.
 */
function linkedImage(link: unknown) {
  const target = (Array.isArray(link) ? link[0] : link) as
    | {
        '@id'?: string;
        image_field?: string;
        image_scales?: Record<
          string,
          Array<ImageInfo & { base_path?: string }>
        >;
      }
    | null
    | undefined;
  const field = target?.image_field || 'image';
  const image = target?.image_scales?.[field]?.[0];
  if (!image?.download) return undefined;
  const base = image.base_path || target?.['@id'];
  if (!base) return undefined;
  return openGraphScale(image, `${base.replace(/\/+$/, '')}/`);
}

function openGraphImage(content: Content) {
  const fields = content as unknown as Record<string, unknown>;
  const candidates = [
    () => ownImage(fields.opengraph_image),
    () => ownImage(fields.preview_image),
    () => linkedImage(fields.preview_image_link),
    () => ownImage(fields.image),
  ];

  for (const candidate of candidates) {
    const image = candidate();
    if (image) return image;
  }
  return undefined;
}

/** An image field of the content itself, whose URLs are full paths. */
function ownImage(field: unknown) {
  const image = field as ImageInfo | null | undefined;
  return image?.download ? openGraphScale(image) : undefined;
}

/**
 * The `hreflang` alternates of a multilingual content item: the item itself
 * and each of its translations, and `x-default` for the translation in the
 * site's default language.
 */
export function getAlternateLinks({
  content,
  site,
  publicURL,
  multilingual,
}: ContentMetaTagsArgs): MetaDescriptor[] {
  const language = contentLanguage(content);
  const translations = content['@components']?.translations?.items;
  if (!multilingual || !language || !translations?.length) return [];

  const alternates = [
    { '@id': content['@id'], language },
    ...translations.filter((item) => item.language && item['@id']),
  ];

  const links: MetaDescriptor[] = alternates.map((item) => ({
    tagName: 'link',
    rel: 'alternate',
    hrefLang: toLanguageTag(item.language),
    href: toAbsoluteURL(publicURL, item['@id']),
  }));

  const defaultLanguage = site?.['plone.default_language'];
  const fallback = alternates.find((item) => item.language === defaultLanguage);
  if (fallback) {
    links.push({
      tagName: 'link',
      rel: 'alternate',
      hrefLang: 'x-default',
      href: toAbsoluteURL(publicURL, fallback['@id']),
    });
  }

  return links;
}

/**
 * The tags in the head of a public content page: its title and description,
 * the canonical link, `noindex` from the SEO fields, the `hreflang`
 * alternates on a multilingual site, Open Graph and Twitter. The
 * `contentMetaTags` utilities add their own after them.
 */
export function getContentMetaTags(
  args: ContentMetaTagsArgs,
): MetaDescriptor[] {
  const { content, site, publicURL } = args;
  // The SEO and Open Graph fields come from behaviors that a site may have.
  const fields = content as unknown as Record<string, unknown>;

  const title = String(fields.seo_title || fields.title || '').replace(
    /­/g,
    '',
  );
  const description = (fields.seo_description || fields.description) as
    string | undefined;
  const ogTitle = String(fields.opengraph_title || title).replace(/­/g, '');
  const ogDescription = (fields.opengraph_description || description) as
    string | undefined;
  const url = toAbsoluteURL(
    publicURL,
    (fields.seo_canonical_url as string | undefined) || content['@id'],
  );
  const language = contentLanguage(content) || site?.['plone.default_language'];
  const image = openGraphImage(content);
  const siteName = site?.['plone.site_title'];

  const tags: MetaDescriptor[] = [
    { title },
    ...(description ? [{ name: 'description', content: description }] : []),
    { name: 'generator', content: 'Plone 7 - https://plone.org' },
    ...(fields.seo_noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    { tagName: 'link', rel: 'canonical', href: url },
    ...getAlternateLinks(args),
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: ogTitle },
    ...(ogDescription
      ? [{ property: 'og:description', content: ogDescription }]
      : []),
    { property: 'og:url', content: url },
    ...(siteName ? [{ property: 'og:site_name', content: siteName }] : []),
    ...(language
      ? [{ property: 'og:locale', content: toOpenGraphLocale(language) }]
      : []),
    ...(args.multilingual
      ? (content['@components']?.translations?.items ?? [])
          .filter((item) => item.language)
          .map((item) => ({
            property: 'og:locale:alternate',
            content: toOpenGraphLocale(item.language),
          }))
      : []),
    ...(image
      ? [
          {
            property: 'og:image',
            content: toAbsoluteURL(publicURL, image.download),
          },
          ...(image.width
            ? [{ property: 'og:image:width', content: String(image.width) }]
            : []),
          ...(image.height
            ? [{ property: 'og:image:height', content: String(image.height) }]
            : []),
        ]
      : []),
    {
      name: 'twitter:card',
      content: image ? 'summary_large_image' : 'summary',
    },
  ];

  const extra = config
    .getUtilities({ type: 'contentMetaTags' })
    .flatMap((utility) => utility.method(args) ?? []);

  return mergeMetaTags(tags, extra);
}

function tagKey(tag: MetaDescriptor): string | undefined {
  const record = tag as Record<string, unknown>;
  if ('title' in record) return 'title';
  if (typeof record.name === 'string') return `name:${record.name}`;
  if (typeof record.property === 'string') return `property:${record.property}`;
  // `rel="alternate"` and `og:locale:alternate` repeat, so only a canonical
  // link replaces the default one.
  if (record.tagName === 'link' && record.rel === 'canonical')
    return 'link:canonical';
  return undefined;
}

/**
 * Appends `extra` to `tags`. A tag in `extra` with the same key as a default
 * tag replaces it, at the default tag's position.
 */
function mergeMetaTags(tags: MetaDescriptor[], extra: MetaDescriptor[]) {
  const result = [...tags];
  const replaced = new Set<string>();
  for (const tag of extra) {
    const key = tagKey(tag);
    const repeatable =
      key === 'property:og:locale:alternate' || key === undefined;
    const index =
      key && !repeatable && !replaced.has(key)
        ? result.findIndex((existing) => tagKey(existing) === key)
        : -1;
    if (index >= 0) {
      result[index] = tag;
      replaced.add(key!);
    } else {
      result.push(tag);
    }
  }
  return result;
}
