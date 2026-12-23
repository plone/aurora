import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText, termText } from '../utils';
import type { Term } from '../utils';

/**
 * A vocabulary term, by its title.
 */
export const SelectViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<Term>) =>
  value ? (
    <span className={clsx(className, 'select', 'widget')}>
      {renderText(children, termText(value))}
    </span>
  ) : null;
