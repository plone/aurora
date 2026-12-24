import type { ComponentType, ReactNode } from 'react';

const COLORS = {
  gray: 'border-solid border-quanta-silver bg-quanta-snow text-quanta-iron',
  blue: 'border-solid border-quanta-sky bg-quanta-arctic text-quanta-royal',
  green:
    'border-solid border-quanta-mint bg-quanta-daiquiri text-quanta-turtle',
  yellow:
    'border-solid border-quanta-banana bg-quanta-cream text-quanta-bronze',
  red: 'border-solid border-quanta-flamingo bg-quanta-ballet text-quanta-wine',
  /** Something that comes from elsewhere. */
  dashed: 'border-dashed border-quanta-dolphin bg-quanta-air text-quanta-iron',
};

export type StatusChipColor = keyof typeof COLORS;

export const chipStyles = (color: StatusChipColor) => `
  m-0 box-border inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 font-sans
  text-xs font-medium whitespace-nowrap
  ${COLORS[color]}
`;

/** What's in a chip: an icon, or a dot, and its text. */
export function ChipContent({
  icon: Icon,
  children,
}: {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  children: ReactNode;
}) {
  return (
    <>
      {Icon ? (
        <Icon aria-hidden className="size-3.5 shrink-0" />
      ) : (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
      )}
      {children}
    </>
  );
}

/** A few words about a row, such as "New", "You" or "Not updated". */
export function StatusChip({
  color = 'gray',
  icon,
  children,
}: {
  color?: StatusChipColor;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  children: ReactNode;
}) {
  return (
    <span className={chipStyles(color)}>
      <ChipContent icon={icon}>{children}</ChipContent>
    </span>
  );
}
