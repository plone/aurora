import * as React from 'react';

const subscribe = () => () => {};

/**
 * Whether the device has Apple's modifier keys. It's `false` on the server and
 * in the first render, so the markup matches.
 */
export function useIsApple() {
  return React.useSyncExternalStore(
    subscribe,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform),
    () => false,
  );
}
