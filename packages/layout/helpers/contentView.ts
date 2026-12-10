import config from '@plone/registry';
import { hasBlocksData } from '@plone/helpers';
import type { Content } from '@plone/types';
import type { ComponentType } from 'react';

/**
 * The view of the content: the view of its layout, else the view of its
 * content type, else the default view.
 */
export function getContentView(content: Content): ComponentType {
  if (content.layout && content.layout in config.views.layoutViews) {
    return config.views.layoutViews[content.layout];
  }
  if (content['@type'] in config.views.contentTypesViews) {
    return config.views.contentTypesViews[content['@type']];
  }
  return config.views.defaultView;
}

/**
 * Whether the content shows the values of its fields: it has no blocks, and
 * no other view than the default view. The route that renders it then loads
 * the schema of its content type, for the default view.
 */
export function showsContentFields(content: Content): boolean {
  return (
    !hasBlocksData(content) &&
    getContentView(content) === config.views.defaultView
  );
}
