import { getKeyLabels } from '../editor/plugins/shortcut-keys';
import { useIsApple } from '../../hooks/use-is-apple';
import { cn } from '../../lib/utils';

/**
 * A key combination as text, such as `⌘⌥2` or `Ctrl+Alt+2`, next to an action.
 * It's hidden from assistive technologies, so it doesn't change the name of
 * the control: that one takes `aria-keyshortcuts`.
 */
export function ShortcutHint({
  className,
  combo,
}: {
  className?: string;
  combo?: string;
}) {
  const isApple = useIsApple();
  if (!combo) return null;

  return (
    <span
      aria-hidden="true"
      data-slot="shortcut-hint"
      className={cn('ml-auto pl-4 text-xs whitespace-nowrap', className)}
    >
      {getKeyLabels(combo, isApple).join(isApple ? '' : '+')}
    </span>
  );
}

/** A key combination as text, for a list of shortcuts. */
export function ShortcutKeysText({ combo }: { combo?: string }) {
  const isApple = useIsApple();
  if (!combo) return null;

  return (
    <kbd className="font-sans text-xs whitespace-nowrap">
      {getKeyLabels(combo, isApple).join(isApple ? '' : '+')}
    </kbd>
  );
}

/** A key combination, with a `kbd` element for each key. */
export function ShortcutKeys({ combo }: { combo: string }) {
  const isApple = useIsApple();

  return (
    <kbd className="inline-flex gap-1 font-sans">
      {getKeyLabels(combo, isApple).map((key) => (
        <kbd
          key={key}
          className={`
            inline-flex h-6 min-w-6 items-center justify-center rounded border bg-muted px-1.5
            font-sans text-xs text-foreground
          `}
        >
          {key}
        </kbd>
      ))}
    </kbd>
  );
}
