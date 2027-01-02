import { useId, type ReactNode } from 'react';

/** A group of the settings of a block, with its title. */
export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="mb-4 flex flex-col gap-3 border-t border-quanta-smoke pt-4"
    >
      <span
        id={id}
        className="text-[11px] font-semibold tracking-wider text-quanta-iron uppercase"
      >
        {title}
      </span>
      {children}
    </div>
  );
}
