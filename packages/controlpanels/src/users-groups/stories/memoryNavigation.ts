import { useCallback, useState } from 'react';
import type { UseBlocker } from '../../provider/ControlPanelsProvider';

/**
 * An app's router in memory, for tests and stories: the current path, and a
 * navigation that `useBlocker` can hold back.
 */
export function useMemoryNavigation(initialPath: string) {
  const [path, setPath] = useState(initialPath);
  const [held, setHeld] = useState<string>();
  const [guard] = useState<{ current: (nextPath: string) => boolean }>(() => ({
    current: () => false,
  }));

  const navigate = useCallback(
    (nextPath: string) =>
      guard.current(nextPath) ? setHeld(nextPath) : setPath(nextPath),
    [guard],
  );
  const useBlocker = useCallback<UseBlocker>(
    (shouldBlock) => {
      guard.current = shouldBlock;
      return {
        isBlocked: held !== undefined,
        proceed: () => {
          if (held !== undefined) setPath(held);
          setHeld(undefined);
        },
        cancel: () => setHeld(undefined),
      };
    },
    [guard, held],
  );
  return { path, navigate, useBlocker };
}
