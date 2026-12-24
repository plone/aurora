import { CheckboxIcon } from '@plone/icons';

/** What a cell can look like. */
export type BoxState =
  | 'on'
  | 'off'
  | 'lockedOn'
  | 'lockedOff'
  /** From another group. */
  | 'inherited'
  | 'failedOn'
  | 'failedOff';

const BOXES: Record<BoxState, string> = {
  on: `
    border-solid border-quanta-sapphire bg-quanta-sapphire text-quanta-air
    forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]
  `,
  off: 'border-solid border-quanta-dolphin bg-quanta-air',
  lockedOn: `
    border-solid border-quanta-pigeon bg-quanta-pigeon text-quanta-air
    forced-colors:bg-[GrayText] forced-colors:text-[Canvas]
  `,
  lockedOff: 'border-solid border-quanta-silver bg-quanta-snow',
  inherited: 'border-dashed border-quanta-iron bg-quanta-snow text-quanta-iron',
  failedOn:
    'border-2 border-solid border-quanta-candy bg-quanta-ballet text-quanta-candy',
  failedOff: 'border-2 border-solid border-quanta-candy bg-quanta-ballet',
};

const CHECKED: BoxState[] = ['on', 'lockedOn', 'inherited', 'failedOn'];

/** The box of a cell, and of its line in the legend. */
export function CellBox({ state }: { state: BoxState }) {
  return (
    <span
      aria-hidden
      className={`
        box-border flex size-4.5 shrink-0 items-center justify-center rounded-[3px] border
        ${BOXES[state]}
      `}
    >
      {CHECKED.includes(state) && <CheckboxIcon className="size-3.5" />}
    </span>
  );
}
