import type { SlateElementProps } from 'platejs/static';
import { SlateElement } from 'platejs/static';
import { BlockInnerContainer } from '@plone/plate/components/ui/block-inner-container';

/**
 * The holiday alert in the Public UI. Plate adds `slate-alert`, and the
 * block anatomy adds `block block-alert category-common`; its box is a
 * surface, so its lines and muted text follow its own colours.
 */
export function AlertElementStatic({ children, ...props }: SlateElementProps) {
  return (
    <SlateElement {...props}>
      <BlockInnerContainer surface="alert">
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
