import type { ConfigType } from '@plone/registry';

export default function install(config: ConfigType) {
  // Agave's skins, as `styles/tokens.css` defines them: the default, then
  // Nieve, which applies with `data-skin="nieve"` on <html>. A theme on top
  // of Agave that brings skins of its own replaces this list.
  config.settings.skins = [
    { name: 'default', title: 'Default' },
    { name: 'nieve', title: 'Nieve' },
  ];
  return config;
}
