import type { ComponentProps } from 'react';
import { PlateElement } from 'platejs/react';
import { BlockInnerContainer } from '@plone/plate/components/ui/block-inner-container';

/** The holiday alert in the editor: the same markup as the static one. */
export function AlertElement({
  children,
  ...props
}: ComponentProps<typeof PlateElement>) {
  return (
    <PlateElement {...props}>
      <BlockInnerContainer data-surface="block">
        <div className="block-alert__body">
          <span
            className="block-alert__icon"
            aria-hidden="true"
            contentEditable={false}
          >
            🔔
          </span>
          <div className="block-alert__content">{children}</div>
        </div>
      </BlockInnerContainer>
    </PlateElement>
  );
}
