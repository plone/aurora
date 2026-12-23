import * as React from 'react';

import {
  useEditorRef,
  useMarkToolbarButton,
  useMarkToolbarButtonState,
} from 'platejs/react';

import { getShortcutCombos } from '../editor/plugins/shortcut-keys';
import { ToolbarButton } from './toolbar';

export function MarkToolbarButton({
  clear,
  nodeType,
  ...props
}: React.ComponentProps<typeof ToolbarButton> & {
  nodeType: string;
  clear?: string[] | string;
}) {
  const editor = useEditorRef();
  const state = useMarkToolbarButtonState({ clear, nodeType });
  const { props: buttonProps } = useMarkToolbarButton(state);

  return (
    <ToolbarButton
      shortcut={getShortcutCombos(editor, `${nodeType}.toggle`)}
      {...props}
      {...buttonProps}
    />
  );
}
