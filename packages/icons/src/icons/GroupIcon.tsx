import React from 'react';
import { Icon } from '../Icon/Icon';
import type { IconPropsWithoutChildren } from '../Icon/Icon';

export const GroupIcon = (props: IconPropsWithoutChildren) => {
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
          d="M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-2 4a2 2 0 1 1 4 0 2 2 0 0 1-4 0ZM2 20a7 7 0 0 1 14 0h-2a5 5 0 0 0-10 0H2ZM15 4a4 4 0 0 1 0 8v-2a2 2 0 1 0 0-4V4ZM17 13.3a7 7 0 0 1 5 6.7h-2a5 5 0 0 0-3-4.58V13.3Z"
          clipRule="evenodd"
        />
      </svg>
    </Icon>
  );
};
