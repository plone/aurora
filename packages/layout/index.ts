import type { ConfigType } from '@plone/registry';
import installSlots from './config/slots';
import installSettings from './config/settings';
import installToast from './config/toast';
import installComponents from './config/components';
import installWidgets from './config/widgets';
import DefaultView from './views/DefaultView';
import FileView from './views/FileView';
import ImageView from './views/ImageView';
import NewsItemView from './views/NewsItemView';
import LinkView from './views/LinkView';
import EventView from './views/EventView';

export default function install(config: ConfigType) {
  // Translation factory
  config.registerUtility({
    name: 'translation',
    type: 'factory',
    method: (id: string) => id,
  });

  config.views.defaultView = DefaultView;
  config.views.contentTypesViews = {
    File: FileView,
    Image: ImageView,
    'News Item': NewsItemView,
    Link: LinkView,
    Event: EventView,
    ...config.views.contentTypesViews,
  };

  config.views.layoutViews = { ...config.views.layoutViews };

  installSettings(config);
  installSlots(config);
  installToast(config);
  installComponents(config);
  installWidgets(config);

  return config;
}
