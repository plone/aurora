import config from '@plone/registry';
import { getBlockThemeStyles } from '@plone/layout/helpers/blockThemeStyles';

export async function loader() {
  const cssLayers = config.settings.cssLayers;
  const css = [
    // The order of the layers comes first.
    `@layer ${cssLayers.join(', ')};`,
    getBlockThemeStyles(config.blocks?.themes),
  ]
    .filter(Boolean)
    .join('\n');

  return new Response(css, {
    status: 200,
    headers: {
      'Content-Type': 'text/css',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=600',
    },
  });
}
