import type { BlocksFormData, JSONSchema } from '@plone/types';
import { getTeaserTextsForTarget, TEASER_TARGET_ATTRS } from './utils';

export function TeaserSchema({
  formData = {} as BlocksFormData,
}: { formData?: BlocksFormData } = {}): JSONSchema {
  return {
    title: 'Teaser',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: [
          'href',
          'overwrite',
          ...(formData?.overwrite
            ? ['title', 'head_title', 'description', 'preview_image']
            : []),
          ...(formData?.href ? ['align', 'openLinkInNewTab'] : []),
        ],
      },
    ],
    properties: {
      href: {
        title: 'Target',
        widget: 'object_browser',
        mode: 'single',
        selectedItemAttrs: [...TEASER_TARGET_ATTRS],
        allowExternals: true,
        // The texts follow a new target, unless the teaser is customized.
        onChangeSideEffects: (
          value: unknown,
          nextData: Record<string, unknown>,
        ) =>
          getTeaserTextsForTarget(
            nextData,
            (Array.isArray(value) ? value[0] : value) as
              Record<string, unknown> | undefined,
          ),
      },
      overwrite: {
        title: 'Customize teaser content',
        description:
          'Check this box to customize the title, description, or image of the target content item for this teaser.',
        type: 'boolean',
        default: false,
      },
      title: {
        title: 'Title',
      },
      head_title: {
        title: 'Head title',
      },
      description: {
        title: 'Description',
        widget: 'textarea',
      },
      preview_image: {
        title: 'Image override',
        widget: 'object_browser',
        mode: 'image',
        allowExternals: true,
        selectedItemAttrs: ['@id', 'image_field', 'image_scales'],
      },
      // Where the image goes: left or right of the text, or above it
      // (`center`). Volto's teasers store it in `styles.align`, which this
      // field reads too.
      align: {
        title: 'Image position',
        widget: 'align',
        default: 'left',
        actions: ['left', 'right', 'center'],
        styleField: true,
      },
      openLinkInNewTab: {
        title: 'Open in a new tab',
        type: 'boolean',
      },
    },
    required: ['href'],
  };
}
