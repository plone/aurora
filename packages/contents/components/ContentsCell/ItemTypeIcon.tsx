import { useRef } from 'react';
import { useHover } from 'react-aria';
import { TooltipTriggerStateContext } from 'react-aria-components';
import { useTooltipTriggerState } from 'react-stately';
import { getContentIcon } from '@plone/helpers';
import type { Brain } from '@plone/types';
import { Tooltip } from '@plone/quanta';

interface Props {
  item: Brain;
}

/**
 * The icon of the type of an item, with the type in a tooltip on hover.
 *
 * The icon is not focusable, so it can't be a `TooltipTrigger`, and the
 * tooltip is only visual: screen readers already hear the type in the label
 * of the item link.
 */
export function ItemTypeIcon({ item }: Props) {
  const Icon = getContentIcon(item['@type'], item.is_folderish);
  const triggerRef = useRef<HTMLSpanElement>(null);
  // The same delays as a `TooltipTrigger`. The `Tooltip` reads the state from
  // the context also when it gets `isOpen`, so it must be provided.
  const state = useTooltipTriggerState();
  const { hoverProps } = useHover({
    onHoverStart: () => state.open(),
    onHoverEnd: () => state.close(),
  });

  return (
    <>
      <span ref={triggerRef} {...hoverProps} className="flex shrink-0">
        <Icon className="size-6 shrink-0 text-quanta-iron" />
      </span>
      <TooltipTriggerStateContext.Provider value={state}>
        <Tooltip triggerRef={triggerRef} placement="top" aria-hidden>
          {item['@type']}
        </Tooltip>
      </TooltipTriggerStateContext.Provider>
    </>
  );
}
