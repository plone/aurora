import type { TColumnElement } from 'platejs';
import type { SlateElementProps } from 'platejs/static';

import { SlateElement } from 'platejs/static';
import {
  ColumnWidthContext,
  parseColumnWidth,
  useColumnWidth,
} from '@plone/helpers';

import { BlockInnerContainer } from './block-inner-container';

export function ColumnElementStatic(props: SlateElementProps<TColumnElement>) {
  const { width } = props.element;
  // Blocks inside read their share of the content width from here, to size
  // their images. Nested columns multiply their shares.
  const columnWidth = useColumnWidth() * parseColumnWidth(width);

  return (
    <div
      className="block-column_group__column"
      style={{ width: width ?? '100%' }}
    >
      <SlateElement {...props}>
        <ColumnWidthContext.Provider value={columnWidth}>
          <div className="block-column__content">{props.children}</div>
        </ColumnWidthContext.Provider>
      </SlateElement>
    </div>
  );
}

export function ColumnGroupElementStatic(props: SlateElementProps) {
  return (
    <SlateElement {...props}>
      <BlockInnerContainer>
        <div className="block-column_group__row">{props.children}</div>
      </BlockInnerContainer>
    </SlateElement>
  );
}
