---
myst:
  html_meta:
    "description": "The tags that Plone Aurora puts in the head of a public content page, and how an add-on adds its own, such as structured data"
    "property=og:description": "The tags that Plone Aurora puts in the head of a public content page, and how an add-on adds its own, such as structured data"
    "property=og:title": "Add tags to the page head"
    "keywords": "Plone Aurora, SEO, canonical, hreflang, Open Graph, JSON-LD, structured data, meta tags, utilities"
---

# Add tags to the page head

The public content pages of Plone Aurora have these tags in their head, rendered on the server:

- the title and the description, from the SEO fields `seo_title` and `seo_description` where the content has them;
- `<link rel="canonical">`, with the absolute public URL of the content, or the `seo_canonical_url` field;
- `<meta name="robots" content="noindex">`, when the `seo_noindex` field is set;
- on a multilingual site, a `<link rel="alternate" hreflang="…">` for the content and each of its translations, and `hreflang="x-default"` for the translation in the site's default language;
- Open Graph: `og:type`, `og:title`, `og:description`, `og:url`, `og:site_name`, `og:locale` and `og:locale:alternate`, and `og:image`, with its size, from the first of the `opengraph_image` field, the `preview_image` field, the image linked in the `preview_image_link` field, or the `image` field;
- `twitter:card`.

The absolute URLs use the origin that the visitor reached the site at, like the XML sitemaps.
Behind a reverse proxy, see {doc}`deploy-behind-a-reverse-proxy`.

The translations come from the `translations` component, which the content request expands by default.

## Add tags from an add-on

Register a `contentMetaTags` utility.
It receives the content, the site data, the public origin as `publicURL`, and whether the site is multilingual.
It returns [React Router meta descriptors](https://reactrouter.com/start/framework/route-module#meta).

Every utility runs for every content page, so it checks the content itself.
The following example adds the structured data (JSON-LD) of an event.

```{code-block} ts
:caption: packages/\<add-on-name>/src/index.ts
import type { ConfigType } from '@plone/registry';
import { toAbsoluteURL } from '@plone/publicui/helpers/contentMetaTags';

export default function install(config: ConfigType) {
  config.registerUtility({
    name: 'event-structured-data',
    type: 'contentMetaTags',
    method: ({ content, publicURL }) => {
      if (content['@type'] !== 'Event') return [];
      return [
        {
          'script:ld+json': {
            '@context': 'https://schema.org',
            '@type': 'Event',
            name: content.title,
            startDate: content.start,
            endDate: content.end,
            url: toAbsoluteURL(publicURL, content['@id']),
          },
        },
      ];
    },
  });

  return config;
}
```

The tags of the utilities follow the default ones.
A tag with the same `name`, `property`, or a canonical link, replaces the default one, so a utility can change a default tag.
