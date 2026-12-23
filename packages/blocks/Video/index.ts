import React from 'react';
import type { BlockConfigBase } from '@plone/types';
import { VideoIcon } from '@plone/icons';

const VideoBlockInfo = {
  id: 'video',
  title: 'Video',
  view: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './VideoBlockView'),
  ),
  edit: React.lazy(
    () => import(/* webpackChunkName: "plone-blocks" */ './VideoBlockEdit'),
  ),
  category: 'media',
  icon: VideoIcon,
  allowedPeertubeInstances: [] as string[],
} satisfies Partial<BlockConfigBase> & {
  allowedPeertubeInstances?: string[];
};

export default VideoBlockInfo;
