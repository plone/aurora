import React, { type JSX, type ReactElement } from 'react';
import type { AriaLabelingProps, DOMProps } from '@react-types/shared';
import { useSlotProps } from '@react-spectrum/utils';
import { filterDOMProps } from '@react-aria/utils';
import clsx from 'clsx';

export interface IconProps extends DOMProps, AriaLabelingProps {
  /**
   * A screen reader only label for the Icon.
   */
  'aria-label'?: string;
  /**
   * The content to display. Should be an SVG.
   */
  children: ReactElement<any>;
  /**
   * Size of Icon (changes based on scale).
   */
  size?: '2xs' | 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl';
  /**
   * A slot to place the icon in.
   * @default 'icon'
   */
  slot?: string;
  /**
   * Indicates whether the element is exposed to an accessibility API.
   */
  'aria-hidden'?: boolean | 'false' | 'true';
  /**
   * Color of the Icon. It can be a HEX color or a CSS custom property.
   */
  color?: string;
  /**
   * Custom class name to apply to the icon.
   */
  className?: string;
  style?: React.CSSProperties;
}

export type IconPropsWithoutChildren = Omit<IconProps, 'children'>;

/**
 * The multiple of `--quanta-icon-size` (0.25rem by default) of each size.
 */
const SIZES = {
  '2xs': 3,
  xs: 4,
  sm: 5,
  base: 6,
  lg: 7,
  xl: 8,
  '2xl': 9,
  '3xl': 10,
} as const satisfies Record<NonNullable<IconProps['size']>, number>;

/**
 * The length of a size, as CSS. `--quanta-icon-size-<size>` overrides one
 * size, and `--quanta-icon-size` scales all of them.
 */
function sizeLength(size: IconProps['size']) {
  if (!size || !(size in SIZES)) return undefined;
  return `var(--quanta-icon-size-${size}, calc(var(--quanta-icon-size, 0.25rem) * ${SIZES[size]}))`;
}

export function Icon(props: IconProps): JSX.Element {
  props = useSlotProps(props, 'icon');
  const { children, size, 'aria-label': ariaLabel, ...otherProps } = props;
  let { 'aria-hidden': ariaHidden } = props;
  if (!ariaHidden) {
    ariaHidden = undefined;
  }

  const color = props.color?.startsWith('--')
    ? `var(${props.color})`
    : props.color;
  const length = sizeLength(size);
  const sizeClass = size ? `icon-${size}` : undefined;

  // The size, the default fill and the pointer events are presentation
  // attributes, not styles: they need no stylesheet, and any CSS rule
  // overrides them. An explicit `color` is an inline style, so it wins.
  //
  // `display` is an inline style too: CSS resets such as Tailwind's preflight
  // make every `svg` a block, which would beat an attribute and break icons
  // inline with text. `--quanta-icon-display` changes it from any CSS rule.
  const style: React.CSSProperties = {
    display: 'var(--quanta-icon-display, inline-block)',
    ...(color && { fill: color }),
    ...otherProps.style,
  };

  return React.cloneElement(children, {
    ...filterDOMProps(otherProps),
    focusable: 'false',
    'aria-label': ariaLabel,
    'aria-hidden': ariaLabel ? ariaHidden || undefined : true,
    role: 'img',
    className: clsx(
      'q',
      'icon',
      sizeClass,
      children.props.className,
      props.className,
    ),
    ...(length && { width: length, height: length }),
    fill: 'currentColor',
    pointerEvents: 'none',
    style,
  });
}
