import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { AddIcon } from '@plone/icons';

/** The button below a list of criteria, or of filters, that adds one. */
export function AddButton({
  children,
  isDisabled,
  onPress,
}: {
  children: ReactNode;
  isDisabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      onPress={onPress}
      isDisabled={isDisabled}
      className={`
        flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg
        border-[1.5px] border-dashed border-quanta-azure bg-quanta-arctic/60 px-4 py-2 text-sm
        font-bold text-quanta-royal
        hover:border-solid hover:border-quanta-sapphire hover:bg-quanta-arctic
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-quanta-cobalt
        disabled:cursor-not-allowed disabled:opacity-50
      `}
    >
      <span
        aria-hidden
        className={`
          flex size-5 items-center justify-center rounded-full bg-quanta-sapphire text-quanta-air
          [&_svg]:size-4
        `}
      >
        <AddIcon />
      </span>
      {children}
    </Button>
  );
}
