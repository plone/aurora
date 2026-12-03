import type { PlateEditorExtension } from '@plone/plate/extensions';
import { insertBlock } from '@plone/plate/components/editor/transforms';
import { AlertPlugin, ALERT_KEY } from '../alert/plugin';

/**
 * Adds the holiday alert to the editor and to the "Text blocks" group of
 * the slash menu.
 */
const extension: PlateEditorExtension = {
  plugins: [AlertPlugin],
  slashMenu: {
    extendGroups: (groups, _editor, { t }) =>
      groups.map((group) =>
        group.group === 'Text blocks'
          ? {
              ...group,
              items: [
                ...group.items,
                {
                  icon: <span aria-hidden="true">🔔</span>,
                  value: ALERT_KEY,
                  label:
                    t?.('xmasTheme.alert.label', {
                      defaultValue: 'Holiday alert',
                    }) ?? 'Holiday alert',
                  description:
                    t?.('xmasTheme.alert.description', {
                      defaultValue: 'A highlighted message with a bell',
                    }) ?? 'A highlighted message with a bell',
                  keywords: ['alert', 'bell', 'holiday', 'christmas'],
                  onSelect: (editor, value) => insertBlock(editor, value),
                },
              ],
            }
          : group,
      ),
  },
};

export default extension;
