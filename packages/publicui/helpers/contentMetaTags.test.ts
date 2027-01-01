import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import {
  getAlternateLinks,
  getContentMetaTags,
  toAbsoluteURL,
  toLanguageTag,
  toOpenGraphLocale,
} from './contentMetaTags';

const publicURL = 'https://www.example.com';
const site = {
  'plone.site_title': 'Example',
  'plone.default_language': 'en',
};

function makeContent(fields: Record<string, unknown> = {}) {
  return {
    '@id': '/de/nachrichten',
    '@type': 'Document',
    title: 'Nachrichten',
    description: 'Alle Nachrichten',
    language: { token: 'de', title: 'Deutsch' },
    '@components': {
      translations: {
        '@id': '/de/nachrichten/@translations',
        items: [
          { '@id': '/en/news', language: 'en' },
          { '@id': '/pt-br/noticias', language: 'pt-br' },
        ],
        root: {},
      },
    },
    ...fields,
  } as unknown as Content;
}

function find(tags: object[], match: Record<string, string>) {
  return tags.filter((tag) =>
    Object.entries(match).every(
      ([key, value]) => (tag as Record<string, unknown>)[key] === value,
    ),
  );
}

describe('URL and language helpers', () => {
  it('makes app URLs absolute, and keeps absolute URLs', () => {
    expect(toAbsoluteURL(publicURL, '/en/news')).toBe(
      'https://www.example.com/en/news',
    );
    expect(toAbsoluteURL(`${publicURL}/`, '/')).toBe(
      'https://www.example.com/',
    );
    expect(toAbsoluteURL(publicURL, 'https://other.org/page')).toBe(
      'https://other.org/page',
    );
  });

  it('converts Plone language codes', () => {
    expect(toLanguageTag('pt-br')).toBe('pt-BR');
    expect(toLanguageTag('de')).toBe('de');
    expect(toOpenGraphLocale('pt-br')).toBe('pt_BR');
  });
});

describe('getAlternateLinks', () => {
  it('links the item, its translations and x-default', () => {
    const links = getAlternateLinks({
      content: makeContent(),
      site,
      publicURL,
      multilingual: true,
    });
    expect(links).toEqual([
      {
        tagName: 'link',
        rel: 'alternate',
        hrefLang: 'de',
        href: 'https://www.example.com/de/nachrichten',
      },
      {
        tagName: 'link',
        rel: 'alternate',
        hrefLang: 'en',
        href: 'https://www.example.com/en/news',
      },
      {
        tagName: 'link',
        rel: 'alternate',
        hrefLang: 'pt-BR',
        href: 'https://www.example.com/pt-br/noticias',
      },
      {
        tagName: 'link',
        rel: 'alternate',
        hrefLang: 'x-default',
        href: 'https://www.example.com/en/news',
      },
    ]);
  });

  it('has no x-default without a translation in the default language', () => {
    const links = getAlternateLinks({
      content: makeContent(),
      site: { ...site, 'plone.default_language': 'it' },
      publicURL,
      multilingual: true,
    });
    expect(find(links, { hrefLang: 'x-default' })).toHaveLength(0);
    expect(links).toHaveLength(3);
  });

  it('is empty on a site that is not multilingual', () => {
    expect(
      getAlternateLinks({ content: makeContent(), site, publicURL }),
    ).toEqual([]);
  });

  it('is empty for an item without translations', () => {
    const content = makeContent({
      '@components': { translations: { items: [] } },
    });
    expect(
      getAlternateLinks({ content, site, publicURL, multilingual: true }),
    ).toEqual([]);
  });
});

describe('getContentMetaTags', () => {
  afterEach(() => {
    delete (config.utilities as Record<string, unknown>).contentMetaTags;
  });

  it('has the title, description, canonical link and Open Graph tags', () => {
    const tags = getContentMetaTags({
      content: makeContent(),
      site,
      publicURL,
      multilingual: true,
    });
    expect(tags).toContainEqual({ title: 'Nachrichten' });
    expect(tags).toContainEqual({
      name: 'description',
      content: 'Alle Nachrichten',
    });
    expect(tags).toContainEqual({
      tagName: 'link',
      rel: 'canonical',
      href: 'https://www.example.com/de/nachrichten',
    });
    expect(tags).toContainEqual({ property: 'og:type', content: 'website' });
    expect(tags).toContainEqual({
      property: 'og:url',
      content: 'https://www.example.com/de/nachrichten',
    });
    expect(tags).toContainEqual({
      property: 'og:site_name',
      content: 'Example',
    });
    expect(tags).toContainEqual({ property: 'og:locale', content: 'de' });
    expect(find(tags, { property: 'og:locale:alternate' })).toEqual([
      { property: 'og:locale:alternate', content: 'en' },
      { property: 'og:locale:alternate', content: 'pt_BR' },
    ]);
    expect(find(tags, { rel: 'alternate' })).toHaveLength(4);
    expect(tags).toContainEqual({ name: 'twitter:card', content: 'summary' });
    expect(find(tags, { name: 'robots' })).toHaveLength(0);
  });

  it('uses the SEO and Open Graph fields', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        seo_title: 'SEO title',
        seo_description: 'SEO description',
        seo_canonical_url: 'https://canonical.example.org/news',
        seo_noindex: true,
        opengraph_title: 'OG title',
      }),
      site,
      publicURL,
    });
    expect(tags).toContainEqual({ title: 'SEO title' });
    expect(tags).toContainEqual({
      name: 'description',
      content: 'SEO description',
    });
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
    expect(tags).toContainEqual({
      tagName: 'link',
      rel: 'canonical',
      href: 'https://canonical.example.org/news',
    });
    expect(tags).toContainEqual({ property: 'og:title', content: 'OG title' });
    expect(tags).toContainEqual({
      property: 'og:description',
      content: 'SEO description',
    });
  });

  it('takes the Open Graph image from the preview image first', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        preview_image: {
          download: '/de/nachrichten/@@images/preview_image-2400-abc.jpeg',
          width: 2400,
          height: 1260,
          scales: {
            great: {
              download: '/de/nachrichten/@@images/preview_image-1200-abc.jpeg',
              width: 1200,
              height: 630,
            },
          },
        },
        image: {
          download: '/de/nachrichten/@@images/image-800-def.jpeg',
          width: 800,
          height: 400,
          scales: {},
        },
      }),
      site,
      publicURL,
    });
    expect(tags).toContainEqual({
      property: 'og:image',
      content:
        'https://www.example.com/de/nachrichten/@@images/preview_image-1200-abc.jpeg',
    });
    expect(tags).toContainEqual({
      property: 'og:image:width',
      content: '1200',
    });
    expect(tags).toContainEqual({
      name: 'twitter:card',
      content: 'summary_large_image',
    });
  });

  it('takes the Open Graph image from a preview_image_link relation', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        preview_image_link: {
          '@id': '/de/bilder/titelbild.jpg',
          '@type': 'Image',
          title: 'Titelbild',
          image_field: 'image',
          image_scales: {
            image: [
              {
                download: '@@images/image-2400-abc.jpeg',
                width: 2400,
                height: 1260,
                scales: {
                  great: {
                    download: '@@images/image-1200-abc.jpeg',
                    width: 1200,
                    height: 630,
                  },
                },
              },
            ],
          },
        },
        image: {
          download: '/de/nachrichten/@@images/image-800-def.jpeg',
          width: 800,
          height: 400,
          scales: {},
        },
      }),
      site,
      publicURL,
    });
    expect(find(tags, { property: 'og:image' })).toEqual([
      {
        property: 'og:image',
        content:
          'https://www.example.com/de/bilder/titelbild.jpg/@@images/image-1200-abc.jpeg',
      },
    ]);
    expect(tags).toContainEqual({
      property: 'og:image:height',
      content: '630',
    });
  });

  it('takes the Open Graph image from a preview_image_link list (Nick)', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        preview_image_link: [
          {
            '@id': '/images/bouganville.jpeg',
            UID: 'b1c2d3',
            title: 'Bouganville',
            image_field: 'image',
            image_scales: {
              image: [
                {
                  download: '@@images/image-2400-abc.jpeg',
                  width: 2400,
                  height: 1600,
                  scales: {
                    large: {
                      download: '@@images/image-800-abc.jpeg',
                      width: 800,
                      height: 533,
                    },
                  },
                },
              ],
            },
          },
        ],
      }),
      site,
      publicURL,
    });
    expect(find(tags, { property: 'og:image' })).toEqual([
      {
        property: 'og:image',
        content:
          'https://www.example.com/images/bouganville.jpeg/@@images/image-800-abc.jpeg',
      },
    ]);
    expect(tags).toContainEqual({
      property: 'og:image:width',
      content: '800',
    });
  });

  it('skips a preview_image_link list without image scales', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        preview_image_link: [
          {
            '@id': '/images/bouganville.jpeg',
            UID: 'b1c2d3',
            title: 'Bouganville',
          },
        ],
      }),
      site,
      publicURL,
    });
    expect(find(tags, { property: 'og:image' })).toHaveLength(0);
    expect(tags).toContainEqual({ name: 'twitter:card', content: 'summary' });
  });

  it('skips an empty preview_image_link list', () => {
    const tags = getContentMetaTags({
      content: makeContent({ preview_image_link: [] }),
      site,
      publicURL,
    });
    expect(find(tags, { property: 'og:image' })).toHaveLength(0);
  });

  it('skips a preview_image_link without image scales', () => {
    const tags = getContentMetaTags({
      content: makeContent({
        preview_image_link: { '@id': '/de/bilder/geloescht', title: 'Weg' },
      }),
      site,
      publicURL,
    });
    expect(find(tags, { property: 'og:image' })).toHaveLength(0);
    expect(tags).toContainEqual({ name: 'twitter:card', content: 'summary' });
  });

  it('adds the tags of the contentMetaTags utilities', () => {
    config.registerUtility({
      name: 'structured-data',
      type: 'contentMetaTags',
      method: ({ content, publicURL }) => [
        {
          'script:ld+json': {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: content.title,
            url: toAbsoluteURL(publicURL, content['@id']),
          },
        },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
    });
    const tags = getContentMetaTags({
      content: makeContent(),
      site,
      publicURL,
    });
    expect(tags).toContainEqual({
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Nachrichten',
        url: 'https://www.example.com/de/nachrichten',
      },
    });
    // A tag with the same name replaces the default one.
    expect(find(tags, { name: 'twitter:card' })).toEqual([
      { name: 'twitter:card', content: 'summary_large_image' },
    ]);
  });

  it('keeps the document title when a utility adds a link with a title', () => {
    const feed = {
      tagName: 'link',
      rel: 'alternate',
      type: 'application/rss+xml',
      title: 'Example feed',
      href: 'https://www.example.com/news/@rss',
    };
    config.registerUtility({
      name: 'feed',
      type: 'contentMetaTags',
      method: () => [feed],
    });
    const tags = getContentMetaTags({
      content: makeContent(),
      site,
      publicURL,
    });
    expect(tags).toContainEqual({ title: 'Nachrichten' });
    expect(tags).toContainEqual(feed);
  });
});
