import React from 'react';
import type { BlockConfigBase } from '@plone/types';
import { VideoIcon } from '@plone/icons';
import { VideoSchema } from './schema';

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
  blockSchema: VideoSchema,
  icon: VideoIcon,
  allowedPeertubeInstances: [] as string[],
} satisfies Partial<BlockConfigBase> & {
  allowedPeertubeInstances?: string[];
};

export default VideoBlockInfo;
