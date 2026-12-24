import { useCallback, useEffect, useRef } from 'react';

/**
 * Buttons are disabled while a change is saved, and the row they belong to
 * moves or goes away, so the keyboard focus would get lost. This puts it on
 * the first of the named controls (`data-focus`) that can take it.
 */
export function useFocusAfter<T extends HTMLElement>(isSaving: boolean) {
  const ref = useRef<T>(null);
  const names = useRef<string[]>([]);

  useEffect(() => {
    if (isSaving || !names.current.length) return;
    const controls = [
      ...(ref.current?.querySelectorAll<HTMLButtonElement>('[data-focus]') ??
        []),
    ].filter((control) => !control.disabled);
    names.current
      .map((name) => controls.find((control) => control.dataset.focus === name))
      .find(Boolean)
      ?.focus();
    names.current = [];
  }, [isSaving]);

  const focusAfter = useCallback((...next: string[]) => {
    names.current = next;
  }, []);

  return { ref, focusAfter };
}
