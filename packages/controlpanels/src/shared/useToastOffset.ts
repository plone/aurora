import { useCallback, useRef } from 'react';

/**
 * Keeps the app's toasts above an element at the bottom of the screen, such as
 * a bar with a Save button. Pass the result as the element's `ref`: while it's
 * on the page, `--toast-offset` of the document is its height.
 */
export function useToastOffset() {
  const stop = useRef<(() => void) | undefined>(undefined);
  return useCallback((element: HTMLElement | null) => {
    stop.current?.();
    stop.current = undefined;
    if (!element) return;
    const { style } = document.documentElement;
    const update = () =>
      style.setProperty('--toast-offset', `${element.offsetHeight}px`);
    update();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(update);
    observer?.observe(element);
    stop.current = () => {
      observer?.disconnect();
      style.removeProperty('--toast-offset');
    };
  }, []);
}
