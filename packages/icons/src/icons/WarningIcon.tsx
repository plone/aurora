import React from 'react';
import { Icon } from '../Icon/Icon';
import type { IconPropsWithoutChildren } from '../Icon/Icon';

export const WarningIcon = (props: IconPropsWithoutChildren) => {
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
          d="M12 3l10.5 18h-21L12 3Zm0 4L5 19h14L12 7Zm-1 4h2v4h-2v-4Zm0 5h2v2h-2v-2Z"
          clipRule="evenodd"
        />
      </svg>
    </Icon>
  );
};
