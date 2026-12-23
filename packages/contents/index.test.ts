import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import installLayout from '@plone/layout';
import { getContentIcon } from '@plone/helpers';
import VideoIcon from '@plone/icons/svg/video.svg?react';
import CollectionIcon from '@plone/icons/svg/collection.svg?react';
import AttachmentIcon from '@plone/icons/svg/attachment.svg?react';
import PageIcon from '@plone/icons/svg/page.svg?react';
import CustomIcon from '@plone/icons/svg/folder.svg?react';
import installContents from './index';

describe('content type icons of @plone/contents', () => {
  afterEach(() => {
    config.settings.contentIcons = {};
  });

  it('keeps the layout icons when contents is installed after layout', () => {
    installLayout(config);
    installContents(config);

    expect(getContentIcon('Video')).toBe(VideoIcon);
    expect(getContentIcon('Collection')).toBe(CollectionIcon);
    expect(getContentIcon('File')).toBe(AttachmentIcon);
    expect(getContentIcon('File')).not.toBe(PageIcon);
  });

  it('keeps an icon an add-on set before layout and contents', () => {
    config.settings.contentIcons = { Video: CustomIcon };

    installLayout(config);
    installContents(config);

    expect(getContentIcon('Video')).toBe(CustomIcon);
    expect(getContentIcon('Collection')).toBe(CollectionIcon);
  });
});
