import { createContext, useContext, type ReactNode } from 'react';

/**
 * Renders the components registered for a slot, or `null` when none applies.
 * The app passes it to `PlateRenderer`, which keeps `@plone/plate` free of the
 * app's slot machinery: Plone Aurora renders its `SlotRenderer` here.
 */
export type RenderSlot = (name: string) => ReactNode;

export const RendererSlotsContext = createContext<RenderSlot | undefined>(
  undefined,
);

/**
 * The content of the slot `name`, or `null` when no app renders slots or no
 * component is registered for it.
 */
export function useRendererSlot(name: string): ReactNode {
  const renderSlot = useContext(RendererSlotsContext);
  return renderSlot?.(name) ?? null;
}
