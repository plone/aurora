import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import type { Content } from '@plone/types';
import { getContentView, showsContentFields } from './contentView';

const DefaultView = () => null;
const FileView = () => null;
const AlbumView = () => null;

const item = (data: Record<string, unknown>) =>
  ({ '@type': 'Custom', title: 'Item', ...data }) as unknown as Content;

describe('content view', () => {
  const { defaultView, contentTypesViews, layoutViews } = config.views;

  beforeEach(() => {
    config.views.defaultView = DefaultView;
    config.views.contentTypesViews = { File: FileView };
    config.views.layoutViews = { album_view: AlbumView };
  });

  afterEach(() => {
    config.views.defaultView = defaultView;
    config.views.contentTypesViews = contentTypesViews;
    config.views.layoutViews = layoutViews;
  });

  describe('getContentView', () => {
    it('gives the view of the layout, then of the type, then the default', () => {
      expect(
        getContentView(item({ '@type': 'File', layout: 'album_view' })),
      ).toBe(AlbumView);
      expect(getContentView(item({ '@type': 'File', layout: 'view' }))).toBe(
        FileView,
      );
      expect(getContentView(item({}))).toBe(DefaultView);
    });
  });

  describe('showsContentFields', () => {
    it('is true for a content without blocks and with the default view', () => {
      expect(showsContentFields(item({}))).toBe(true);
    });

    it('is false for a content with blocks', () => {
      expect(
        showsContentFields(item({ blocks: {}, blocks_layout: { items: [] } })),
      ).toBe(false);
    });

    it('is false for a content with a view of its own', () => {
      expect(showsContentFields(item({ '@type': 'File' }))).toBe(false);
      expect(showsContentFields(item({ layout: 'album_view' }))).toBe(false);
    });
  });
});
