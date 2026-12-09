import { useEffect, useState } from 'react';

/**
 * `value`, once it has stopped changing for `delay` ms: searches wait for the
 * user to stop typing. The first render returns `value` at once. Prior art:
 * the local hook in `packages/cmsui/components/ArrayWidget/ArrayWidget.tsx`.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
