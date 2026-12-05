import type { PlateElementProps } from 'platejs/react';

import clsx from 'clsx';
import { PlateElement } from 'platejs/react';

import type {
  TAccordionElement,
  TAccordionPanelElement,
} from '../editor/plugins/accordion/types';
import { BlockInnerContainer } from './block-inner-container';

export function AccordionElement(props: PlateElementProps<TAccordionElement>) {
  const { children, element } = props;

  return (
    <PlateElement
      {...props}
      attributes={{
        ...props.attributes,
        'data-exclusive': element.exclusive === false ? 'false' : 'true',
      }}
    >
      <BlockInnerContainer>{children}</BlockInnerContainer>
    </PlateElement>
  );
}

export function AccordionPanelElement(
  props: PlateElementProps<TAccordionPanelElement>,
) {
  return (
    <PlateElement
      {...props}
      className={clsx(props.className, 'block-accordion__panel')}
      attributes={{ ...props.attributes, 'data-open': 'true' }}
    >
      {props.children}
    </PlateElement>
  );
}

export function AccordionPanelTitleElement(props: PlateElementProps) {
  return (
    <PlateElement
      {...props}
      className={clsx(props.className, 'block-accordion__heading')}
    >
      <div className="block-accordion__title">{props.children}</div>
    </PlateElement>
  );
}

export function AccordionPanelContentElement(props: PlateElementProps) {
  return (
    <PlateElement
      {...props}
      className={clsx(props.className, 'block-accordion__content')}
    >
      {props.children}
    </PlateElement>
  );
}
