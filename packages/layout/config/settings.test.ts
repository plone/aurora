import { afterEach, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import VideoIcon from '@plone/icons/svg/video.svg?react';
import AttachmentIcon from '@plone/icons/svg/attachment.svg?react';
import CollectionIcon from '@plone/icons/svg/collection.svg?react';
import CustomIcon from '@plone/icons/svg/folder.svg?react';
import installSettings from './settings';

describe('content type icons', () => {
  afterEach(() => {
    config.settings.contentIcons = {};
  });

  it('sets the default icons when none are registered', () => {
    installSettings(config);

    expect(config.settings.contentIcons.Video).toBe(VideoIcon);
    expect(config.settings.contentIcons.Collection).toBe(CollectionIcon);
    expect(config.settings.contentIcons.File).toBe(AttachmentIcon);
  });

  it('keeps an icon an add-on set before the install', () => {
    config.settings.contentIcons = { Video: CustomIcon };

    installSettings(config);

    expect(config.settings.contentIcons.Video).toBe(CustomIcon);
    expect(config.settings.contentIcons.Collection).toBe(CollectionIcon);
    expect(config.settings.contentIcons.File).toBe(AttachmentIcon);
  });
});
