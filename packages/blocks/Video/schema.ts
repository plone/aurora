import type { BlockSchemaArgs, JSONSchema } from '@plone/types';

export function VideoSchema(_args: BlockSchemaArgs = {}): JSONSchema {
  return {
    title: 'Video',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: ['url'],
      },
    ],
    properties: {
      // No `url` widget: it refuses the path of an MP4 of the site, which the
      // block plays. The block itself says when it can't play the URL.
      url: {
        title: 'Video URL',
        description: 'YouTube, Vimeo or MP4',
      },
    },
    required: [],
  };
}
