import * as React from 'react';

import { BlockSelectionPlugin } from '@platejs/selection/react';
import { useEditorRef, usePluginOption } from 'platejs/react';

import {
  getShortcutGroups,
  KEYBOARD_SHORTCUTS_KEY,
  type ShortcutRow,
} from '../editor/plugins/keyboard-shortcuts';
import { useTranslation } from '../editor/plugins/i18n';
import { useIsApple } from '../../hooks/use-is-apple';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './dialog';
import { ShortcutKeys } from './shortcut';

function RowKeys({ combos = [], typed }: ShortcutRow) {
  const { t } = useTranslation();

  if (typed) {
    return (
      <>
        <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
          {typed.trimEnd()}
        </code>
        {typed.endsWith(' ') && (
          <span className="text-xs text-muted-foreground">
            {t('plate.shortcuts.space', { defaultValue: 'then space' })}
          </span>
        )}
      </>
    );
  }

  return combos.map((combo, index) => (
    <React.Fragment key={combo}>
      {index > 0 && (
        <span className="text-xs text-muted-foreground">
          {t('plate.shortcuts.or', { defaultValue: 'or' })}
        </span>
      )}
      <ShortcutKeys combo={combo} />
    </React.Fragment>
  ));
}

/** The shortcuts that work in this editor. */
export function KeyboardShortcutsDialog() {
  const editor = useEditorRef();
  const open = !!usePluginOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open');
  const isApple = useIsApple();
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) =>
        editor.setOption({ key: KEYBOARD_SHORTCUTS_KEY }, 'open', next)
      }
    >
      <DialogContent
        className={`
          max-h-[85vh] overflow-y-auto
          sm:max-w-3xl
        `}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // With blocks selected, the focus goes back to them.
          if (
            editor.plugins[BlockSelectionPlugin.key] &&
            editor.getOption(BlockSelectionPlugin, 'isSelectingSome')
          ) {
            editor.getApi(BlockSelectionPlugin).blockSelection.focus();
          } else {
            editor.tf.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t('plate.shortcuts.title', { defaultValue: 'Keyboard shortcuts' })}
          </DialogTitle>
          <DialogDescription>
            {t('plate.shortcuts.description', {
              defaultValue: 'What you can press or type in this editor.',
            })}
          </DialogDescription>
        </DialogHeader>

        <div
          className={`
            gap-8
            sm:columns-2
          `}
        >
          {getShortcutGroups(editor, t, isApple).map((group) => (
            <section key={group.id} className="mb-6 break-inside-avoid">
              <h3 className="mb-1 text-sm font-semibold">{group.label}</h3>
              <dl>
                {group.rows.map((row) => (
                  <div
                    key={row.id}
                    className={`
                      flex min-h-9 items-center justify-between gap-4 border-b border-muted py-1
                      text-sm
                    `}
                  >
                    <dt>{row.label}</dt>
                    <dd className="flex flex-wrap items-center justify-end gap-1.5">
                      <RowKeys {...row} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
