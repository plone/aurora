import type { SlateElementProps } from 'platejs/static';
import { SlateElement } from 'platejs/static';
import { BlockInnerContainer } from '@plone/plate/components/ui/block-inner-container';

/**
 * The holiday alert in the Public UI. Plate adds `slate-alert`, and the
 * block anatomy adds `block block-alert category-common`; its box is a
 * block theme (`data-surface="block"`), so `@plone/layout` paints it with
 * the colours its parent sets, and its lines and muted text follow them.
 */
export function AlertElementStatic({ children, ...props }: SlateElementProps) {
  return (
    <SlateElement {...props}>
      <BlockInnerContainer data-surface="block">
        <div className="block-alert__body">
          <span className="block-alert__icon" aria-hidden="true">
            🔔
          </span>
          <div className="block-alert__content">{children}</div>
        </div>
      </BlockInnerContainer>
    </SlateElement>
  );
}
