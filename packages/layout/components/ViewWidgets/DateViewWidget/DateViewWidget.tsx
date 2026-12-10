import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText, useFormattedDate } from '../utils';

/**
 * A date, in the language of the page.
 */
export const DateViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) => {
  const text = useFormattedDate(value, false);
  return text ? (
    <span className={clsx(className, 'date', 'widget')}>
      {renderText(children, text)}
    </span>
  ) : null;
};
