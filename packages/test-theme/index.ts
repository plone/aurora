import type { ConfigType } from '@plone/registry';

/**
 * A theme in plain CSS, without Tailwind, that replaces Agave. It registers
 * nothing: its styles, which only set token contract values, are all it
 * brings. The app loads it, without Agave, only when the
 * `PLONE_PLAIN_THEME` environment variable is set at build time.
 */
export default function install(config: ConfigType) {
  return config;
}
