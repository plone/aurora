import type { JSONSchema } from '@plone/types';

/** The banner's settings: its texts and its colour variant. */
export function ChristmasBannerSchema(): JSONSchema {
  return {
    title: 'Christmas banner',
    fieldsets: [
      {
        id: 'default',
        title: 'Default',
        fields: ['greeting', 'message', 'decorations', 'variant'],
      },
    ],
    properties: {
      greeting: { title: 'Greeting' },
      message: { title: 'Message', widget: 'textarea' },
      decorations: { title: 'Decorations', default: '🎄 ❄️ 🎁' },
      variant: {
        title: 'Variant',
        choices: [
          ['evergreen', 'Evergreen'],
          ['candy-cane', 'Candy cane'],
          ['gold', 'Gold'],
        ],
        default: 'evergreen',
      },
    },
    required: [],
  };
}
