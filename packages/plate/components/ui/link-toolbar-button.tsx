import * as React from 'react';

import {
  useLinkToolbarButton,
  useLinkToolbarButtonState,
} from '@platejs/link/react';
import { Link } from 'lucide-react';

import { ToolbarButton } from './toolbar';

/** The keys of Plate's link toolbar (`triggerFloatingLinkHotkeys`). */
export const LINK_SHORTCUT = ['mod+k'];

export function LinkToolbarButton(
  props: React.ComponentProps<typeof ToolbarButton>,
) {
  const state = useLinkToolbarButtonState();
  const { props: buttonProps } = useLinkToolbarButton(state);

  return (
    <ToolbarButton
      {...props}
      {...buttonProps}
      data-plate-focus
      tooltip="Link"
      shortcut={LINK_SHORTCUT}
    >
      <Link />
    </ToolbarButton>
  );
}
