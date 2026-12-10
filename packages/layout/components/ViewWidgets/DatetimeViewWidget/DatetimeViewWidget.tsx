import clsx from 'clsx';
import type { ViewWidgetProps } from '../../../helpers/viewWidgets';
import { renderText, useFormattedDate } from '../utils';

/**
 * A date and a time, in the language of the page.
 */
export const DatetimeViewWidget = ({
  value,
  children,
  className,
}: ViewWidgetProps<string>) => {
  const text = useFormattedDate(value, true);
  return text ? (
    <span className={clsx(className, 'datetime', 'widget')}>
      {renderText(children, text)}
    </span>
  ) : null;
};
