import { inputStyles } from '@plone/quanta';
import type { InputRenderProps } from 'react-aria-components';

/**
 * The Quanta field styles for a bare `Input` or `TextArea` in the contents
 * modals: they show where the user is typing, with the same focus ring as
 * the Quanta fields (like `TextField` and `DateTimePicker`).
 */
export const fieldStyles = (className: string) => (props: InputRenderProps) =>
  inputStyles({ ...props, className });

/**
 * The focus ring of the Quanta fields, for the trigger of a Quanta `Select`:
 * on its own, it shows only on keyboard focus.
 */
export const selectFocusStyles = `
  [&_button[data-focused]]:bg-quanta-air
  [&_button[data-focused]]:inset-ring-2
  [&_button[data-focused]]:inset-ring-quanta-cobalt
`;
