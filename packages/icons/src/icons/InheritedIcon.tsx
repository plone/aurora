import React from 'react';
import { Icon } from '../Icon/Icon';
import type { IconPropsWithoutChildren } from '../Icon/Icon';

export const InheritedIcon = (props: IconPropsWithoutChildren) => {
  return (
    <Icon {...props}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
      >
        <path
          fillRule="evenodd"
          d="M5 4h2v9h8.17l-3.58-3.59L13 8l6 6-6 6-1.41-1.41L15.17 15H5V4Z"
          clipRule="evenodd"
        />
      </svg>
    </Icon>
  );
};
