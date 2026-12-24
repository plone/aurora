import { CONTENT_RULES_BASE_PATH } from '@plone/controlpanels';

/** Where Aurora shows the content rules control panel. */
export const CONTENT_RULES_PATH = `/@@${CONTENT_RULES_BASE_PATH.slice(1)}`;

/** The page with the rules of a folder, or of the site itself (`/`). */
export const placeRulesHref = (path: string) =>
  `/@@rules${path === '/' ? '' : path}`;
