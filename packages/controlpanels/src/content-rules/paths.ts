/**
 * Where the content rules control panel lives in Volto, and the screens'
 * default `basePath`. Aurora has it at `/@@controlpanel/content-rules`.
 */
export const CONTENT_RULES_BASE_PATH = '/controlpanel/content-rules';

/** The URL of a rule's page. */
export const contentRuleHref = (basePath: string, id: string): string =>
  `${basePath}/${encodeURIComponent(id)}`;

/** The URL of a place's rules page in Volto, the default `placeHref`. */
export const defaultPlaceHref = (path: string): string =>
  `${path === '/' ? '' : path}/rules`;
